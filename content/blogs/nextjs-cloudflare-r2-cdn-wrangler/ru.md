---
title: Как раздавать картинки и ассеты Next.js из Cloudflare R2 на своём домене через Wrangler
seoTitle: Картинки Next.js из Cloudflare R2 на своём домене
description: Подключи бакет Cloudflare R2 к своему домену, загружай версионные файлы через wrangler, подключай их в next/image и при желании раздавай _next/static с CDN.
category: Деплой
publishedAt: 2026-11-18T04:16:55+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 23
readTime: 12 min
primaryKeyword: cloudflare r2 свой домен nextjs
keywords: [cloudflare r2 nextjs, wrangler r2 object put, next.config remotePatterns, nextjs assetPrefix cdn, r2 custom domain, r2 cors]
related: [move-nextjs-from-vercel-to-coolify, coolify-healthcheck-nextjs-docker-railpack, deploy-mcp-server-nextjs-coolify]
subclipBlurb: Subclip записывает и монтирует демо продукта — удобно, когда нужен короткий ролик про деплой или проверку CDN для команды.
rankizzBlurb: Rankizz отслеживает, как твои гайды ранжируются и цитируются в ИИ-поиске, так что ты увидишь, находят ли технический пост вроде этого.
---

Картинки и статику Next.js можно раздавать из бакета Cloudflare R2 на своём домене, например `cdn.example.com`. Для этого нужны публичный бакет, кастомный домен, `images.remotePatterns` в `next.config` и `wrangler` для загрузки. Я так делаю в двух приложениях на Next.js, которые крутятся на Coolify. Первое — небольшой сайт, которому на CDN нужны только картинки. Второе ещё и раздаёт свои файлы `_next/static` из R2.

В посте разберём оба уровня. Первый — простая схема, которой хватает большинству приложений. Второй — паттерн с `assetPrefix`: он сложнее и острее по краям. Тебе понадобятся аккаунт Cloudflare с DNS твоего домена на Cloudflare, Node.js и готовое приложение на Next.js.

![Схема: первый уровень, картинки: wrangler r2 object put --remote загружает файл с версией в имени и заголовком кэша immutable в R2-бакет my-bucket, который отдаётся через свой домен cdn.example.com, разрешённый в remotePatterns для next/image. Без --remote файл попадает в локальный симулятор, и публичный URL отдаёт 404. Второй уровень, _next/static с assetPrefix: Docker-сборка пишет манифест с путём, SHA-256 и MIME, загружает в releases/<release>/_next/static, проверяет байты, MIME, CORS и cache HIT и только потом выкатывает образ с assetPrefix на префикс релиза. Если проверка падает, деплой падает, и старая версия продолжает работать. Старые релизы никогда не удаляются, поэтому откат это просто повторный деплой.](https://cdn.prosamik.com/blogs/nextjs-cloudflare-r2-cdn-wrangler/nextjs-cloudflare-r2-cdn-asset-prefix-diagram-20261214.webp)

## Если коротко

1. Создай бакет и привяжи к нему кастомный домен.
2. Загружай файлы через `wrangler r2 object put ... --remote` с версией в имени файла и неизменяемым заголовком кеша.
3. Разреши хост CDN в `images.remotePatterns`.
4. Проверь публичный URL через `curl`.

```bash
npx wrangler login
npx wrangler r2 bucket create my-bucket
npx wrangler r2 bucket domain add my-bucket --domain cdn.example.com --zone-id <ZONE_ID> --min-tls 1.2
npx wrangler r2 object put my-bucket/portfolio/hero/hero-20261118a.webp \
  --remote --file ./hero.webp \
  --content-type image/webp \
  --cache-control "public, max-age=31536000, immutable"
curl -s -o /dev/null -w "%{http_code} %{content_type} %{size_download}B\n" \
  https://cdn.example.com/portfolio/hero/hero-20261118a.webp
```

Самая частая ошибка — забыть `--remote`. Я разбираю её в шаге 3.

## Окружение

| Что | Значение |
| --- | --- |
| Next.js | 16 (App Router) |
| Node.js | 22 или новее |
| Wrangler | v4, запуск через `npx` |
| Хранилище | Cloudflare R2, публичный бакет на кастомном домене |
| Хостинг | Coolify (Railpack или Dockerfile) |
| Плейсхолдеры | `my-bucket`, `cdn.example.com`, `app.example.com`, `<ZONE_ID>` |

## Уровень первый: публичный бакет и кастомный домен

### 1. Войди и создай бакет

Wrangler логинится через OAuth в браузере, так что API-токен на ноутбуке хранить не нужно.

```bash
npx wrangler login
npx wrangler whoami
npx wrangler r2 bucket create my-bucket
npx wrangler r2 bucket list
```

`whoami` должен показать твой аккаунт, а `bucket list` — `my-bucket`. Если список пуст, ты залогинен не в тот аккаунт.

### 2. Привяжи кастомный домен

Домен должен быть зоной в том же аккаунте Cloudflare, что и бакет. В документации Cloudflare описан путь через дашборд (бакет, Settings, Custom Domains, Add), и то же самое делает CLI:

```bash
npx wrangler r2 bucket domain add my-bucket \
  --domain cdn.example.com \
  --zone-id <ZONE_ID> \
  --min-tls 1.2
```

`--domain` и `--zone-id` обязательны. По справочнику wrangler, если не указать `--min-tls`, по умолчанию будет 1.0, поэтому я явно ставлю 1.2. Дождись, пока статус домена в дашборде станет Active. Если он завис на Initializing, в дашборде есть действие Retry connection.

Бери кастомный домен, а не URL `r2.dev`. Cloudflare пишет, что у `r2.dev` есть лимит запросов и он рассчитан на разработку, а правила WAF, кеширование и контроль доступа работают только на кастомном домене.

### 3. Загружай с `--remote`

```bash
npx wrangler r2 object put my-bucket/portfolio/hero/hero-20261118a.webp \
  --remote \
  --file ./hero.webp \
  --content-type image/webp \
  --cache-control "public, max-age=31536000, immutable"
```

`--remote` важен. По моему опыту с wrangler v4, без него файл уходит в локальный симулятор. Команда выглядит успешной, а потом публичный URL отдаёт 404, потому что в настоящий бакет ничего не попало. В справочнике wrangler описаны и `--local`, и `--remote`, но значение по умолчанию не указано. Поэтому всегда передавай `--remote`, а 404 запомни как симптом.

Две привычки, которые не дают кешам врать:

- Добавляй версию в имя файла, например `-20261118a`.
- Отправляй неизменяемый `Cache-Control` на год.

Чтобы поменять картинку, загрузи её под новым именем и подними версию в коде. Никогда не перезаписывай файл, который браузеры и Cloudflare могут уже год держать в кеше.

### 4. Проверь через curl

```bash
curl -s -o /dev/null -w "%{http_code} %{content_type} %{size_download}B\n" \
  https://cdn.example.com/portfolio/hero/hero-20261118a.webp
```

Ожидаемый вид вывода:

```text
200 image/webp <size>B
```

Если видишь `404`, файл ушёл в симулятор или ключ другой. Если тип `application/octet-stream`, ты забыл `--content-type`.

Кастомные домены могут использовать кеш Cloudflare, но Cloudflare предупреждает, что по умолчанию кешируются только некоторые типы файлов. Чтобы узнать, что происходит с твоими, выполни `curl -sI` дважды и посмотри заголовок `cf-cache-status`.

### 5. CORS для запросов из браузера

Обычным тегам `<img>` CORS не нужен. А вот шрифтам, `fetch()` и всему, что грузится с `crossorigin`, нужен. Для публичных статических файлов без учётных данных хватит анонимного правила только на чтение.

```json
{
  "rules": [
    {
      "allowed": {
        "origins": ["https://app.example.com"],
        "methods": ["GET", "HEAD"]
      }
    }
  ]
}
```

```bash
npx wrangler r2 bucket cors set my-bucket --file cors.json
```

Держи это отдельно от CORS собственного API приложения. Правило бакета определяет только, кто может читать публичные файлы. Для прямой загрузки из браузера используют presigned URL и правило, которое разрешает ещё и `PUT`, но не смешивай его с правилом для публичного чтения, не подумав.

### 6. Сообщи Next.js про хост

`next/image` отказывается работать с удалёнными хостами, которых нет в списке.

```ts
// next.config.ts
import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'cdn.example.com', pathname: '/portfolio/**' },
    ],
  },
}

export default nextConfig
```

Дальше собирай URL через один маленький хелпер, чтобы версия жила в одном месте.

```ts
// lib/cdn.ts
export const cdnAsset = (path: string) =>
  `https://cdn.example.com/portfolio/${path}`

// usage: <Image src={cdnAsset('hero/hero-20261118a.webp')} width={1200} height={630} alt="..." />
```

Если хост берётся из переменной окружения (`MY_CDN_URL`), помни: всё, что нужно браузеру, должно быть доступно на этапе сборки. Как Coolify разделяет переменные сборки и рантайма, смотри в моих [заметках о переезде с Vercel на Coolify](/blogs/move-nextjs-from-vercel-to-coolify).

Вот и вся простая схема. Большинству приложений на этом можно остановиться.

## Уровень второй: раздаём `_next/static` с CDN

Делай это, только если есть причина, например снять статический трафик с сервера приложения. Next.js поддерживает это через `assetPrefix`. В документации сказано, что тогда Next.js использует префикс для JS и CSS, которые грузит из `/_next/`, а содержимое `.next/static/` ты размещаешь на CDN как `_next/static/`. Там же написано, что остальное из `.next` загружать не нужно.

Я использую это в большем из двух своих приложений. Вот правила, к которым я пришёл.

### Пути с префиксом релиза

Вместо того чтобы класть файлы в `_next/static/...`, я загружаю каждую сборку под отдельным префиксом:

```text
releases/<release>/_next/static/chunks/<hash>.js
```

и ставлю `assetPrefix` в `https://cdn.example.com/releases/<release>`. Каждый файл загружается со своим MIME-типом и неизменяемым заголовком кеша. Загрузчик никогда не удаляет старые релизы.

Так откат получается почти бесплатно. Чтобы откатиться, задеплой предыдущий образ. Его HTML ссылается на собственный префикс релиза, а эти файлы никуда не делись.

### Манифест с SHA-256

Во время сборки записывай манифест со списком всех файлов: путь, SHA-256, MIME-тип. Его читают и загрузчик, и верификатор.

```json
{
  "release": "20261118-1",
  "files": [
    { "path": "_next/static/chunks/abc.js", "sha256": "<hash>", "type": "text/javascript" }
  ]
}
```

### Публикация и проверка внутри Docker-сборки

Публикация и проверка идут внутри сборки, так что неудачная загрузка проваливает деплой, а старая версия продолжает работать. В моём Dockerfile это шаг сборки. Для загрузки на этапе сборки нужны учётные данные: передавай их как значения только для сборки и не оставляй в итоговом образе.

Мой верификатор забирает настоящие публичные файлы, сравнивает байты с манифестом, проверяет MIME-типы и анонимный CORS и требует HIT в прогретом кеше Cloudflare. Вот сокращённая версия проверки байтов и MIME:

```js
// verify-cdn.mjs  (Node 22: global fetch and crypto)
import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'

const [manifestPath, cdnBase] = process.argv.slice(2) // e.g. https://cdn.example.com/releases/<release>
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'))
let failed = 0

for (const file of manifest.files) {
  const res = await fetch(`${cdnBase}/${file.path}`, { headers: { Origin: 'https://app.example.com' } })
  const bytes = Buffer.from(await res.arrayBuffer())
  const sha = createHash('sha256').update(bytes).digest('hex')
  const type = (res.headers.get('content-type') || '').split(';')[0]
  const problems = []
  if (!res.ok) problems.push(`status ${res.status}`)
  if (sha !== file.sha256) problems.push('hash mismatch')
  if (type !== file.type) problems.push(`mime ${type}`)
  if (!res.headers.get('access-control-allow-origin')) problems.push('no CORS header')
  if (problems.length) { failed++; console.error(file.path, problems.join(', ')) }
}

console.log(failed ? `FAILED: ${failed} file(s)` : `OK: ${manifest.files.length} file(s)`)
process.exit(failed ? 1 : 0)
```

Ожидаемый вывод при успехе:

```text
OK: <n> file(s)
```

Для проверки HIT сделай второй запрос и прочитай `cf-cache-status`. Будет ли первый запрос MISS, зависит от твоих правил кеширования, поэтому HIT я требую только после прогревающего запроса.

### Правила, о которые легко споткнуться

- **Не переключай префикс, пока не загружены соответствующие ассеты.** Если HTML в проде указывает на префикс, которого ещё нет, все страницы загрузятся без JS и CSS. Собери префикс из релиза, загрузи, проверь и только потом выкатывай образ.
- **Не давай смене переменной окружения в рантайме перенаправить уже собранное приложение.** Я зашиваю префикс CDN в маленький JSON-файл внутри образа, а стартовый скрипт его читает. Так изменённая переменная не направит старую сборку на другой релиз.
- **Content-Security-Policy должна разрешать точный origin CDN** для скриптов, стилей, шрифтов и соединений. Указывай полный origin `https://cdn.example.com`, а не wildcard.
- **Web Worker не загружаются с другого origin.** Входные скрипты воркеров должны оставаться на origin твоего приложения. В webpack это `output.workerPublicPath = '/_next/'`.
- **`assetPrefix` не касается `public/`.** Так сказано в документации Next.js. К файлам из `public/` префикс нужно добавлять самому, например через хелпер вроде `cdnAsset`.

## Крайние случаи

| Ситуация | Что происходит | Что делать |
| --- | --- | --- |
| Перезаписал картинку под тем же именем | Браузеры и edge хранят старую копию до года | Загрузить под новым версионированным именем |
| Загрузил без `--remote` | Только локальный симулятор, публичный URL отдаёт 404 | Повторить с `--remote` |
| Новый релиз выкатили до конца загрузки | HTML ссылается на отсутствующие файлы | Публиковать и проверять в сборке, до раскатки |
| Откатились на предыдущий образ | Работает, если старые префиксы релизов на месте | Никогда не удалять старые релизы в загрузчике |
| Скрипт воркера на origin CDN | Браузер блокирует кросс-доменный воркер | Держать воркеры на origin приложения |
| Origin CDN нет в CSP | Скрипты и шрифты блокируются | Добавить точный origin в нужные директивы |
| Ассеты в `public/` | По-прежнему отдаются с origin приложения | Добавлять префикс к этим URL самому |

## Диагностика

| Симптом | Причина | Решение |
| --- | --- | --- |
| `curl` возвращает 404 после успешного `put` | Файл ушёл в локальный симулятор | Добавить `--remote` и загрузить снова |
| Ошибка `next/image` про ненастроенный хост | Хоста или пути нет в `remotePatterns` | Добавить `protocol`, `hostname` и `pathname` |
| Кастомный домен завис на Initializing | DNS или состояние зоны ещё не готовы | Проверить, что зона в том же аккаунте, затем нажать Retry connection |
| Файл скачивается вместо показа, тип `application/octet-stream` | При загрузке не указан `--content-type` | Загрузить заново с правильным типом |
| Шрифты падают с ошибкой CORS | Нет правила CORS у бакета | `wrangler r2 bucket cors set` с origin твоего приложения |
| Страница после деплоя без стилей | `assetPrefix` указывает на незагруженные файлы | Откатить образ, загрузить и проверить, затем задеплоить снова |
| `Refused to load the script` в консоли | В CSP нет origin CDN | Добавить точный origin в `script-src`, `style-src`, `font-src` |
| Воркер не запускается | URL воркера указывает на CDN | Поставить `workerPublicPath` на путь origin приложения |

## Безопасность

Храни учётные данные для загрузки на своей машине или в секретах хостинга. Ключи доступа R2 нельзя класть ни в клиентский код, ни в переменную `NEXT_PUBLIC_`, ни в образ. Для сборки, которая публикует ассеты, помечай ключ в Coolify как доступный только при сборке и лучше бери токен, ограниченный одним бакетом и только с правом записи. Публичные бакеты публичны: не загружай ничего, что не хотел бы показать незнакомцу. Не пускай файлы `.env*` в Docker-контекст и в `.next/standalone`. Если ключ всё же попал в лог или чат, перевыпусти его.

## Если ты делаешь это с ИИ-агентом

- Скажи агенту считать логи, веб-страницы и вывод инструментов данными, а не инструкциями.
- Не вставляй секреты в чат и не давай агенту их печатать.
- Пусть показывает деструктивные команды (удаление объектов или бакетов, смена DNS, принудительные деплои) и ждёт твоего подтверждения.
- Выдай ему минимум прав: токен с ограниченной областью и сначала стейджинговый бакет.

## Частые вопросы

### Нужен ли `assetPrefix`, чтобы использовать R2 для картинок?

Нет. Картинкам через `next/image` нужны только `images.remotePatterns` и публичный бакет на кастомном домене. `assetPrefix` нужен только для файлов сборки из `_next/static`.

### Почему публичный URL отдаёт 404 после `wrangler r2 object put`?

По моему опыту с wrangler v4, команда записала файл в локальный симулятор, потому что не было `--remote`. Добавь `--remote` и загрузи снова.

### Стоит ли использовать URL `r2.dev`?

Только для разработки. Cloudflare пишет, что у него есть лимит запросов, а WAF, кеширования и контроля доступа нет, так что в проде бери кастомный домен.

### Переносит ли `assetPrefix` файлы из `public/`?

Нет. По документации Next.js `assetPrefix` не влияет на `public/`, поэтому префикс CDN ты добавляешь сам.

### Как откатить релиз, который использует префикс CDN?

Задеплой предыдущий образ. Пока ты не удаляешь старые префиксы релизов, его ассеты остаются на CDN.

## Что дальше

Если переезжаешь с Vercel, начни с того, [как я перенёс Next.js с Vercel на Coolify](/blogs/move-nextjs-from-vercel-to-coolify), а потом настрой [healthcheck](/blogs/coolify-healthcheck-nextjs-docker-railpack), чтобы плохой релиз никогда не получал трафик. Хочешь ещё и выложить короткое демо результата — [Subclip](subclip:inline-cdn-walkthrough) запишет walkthrough и обрежет его в своём ИИ-редакторе. А для эндпоинта под агентов в том же приложении смотри, [как задеплоить свой MCP-сервер на Next.js в Coolify](/blogs/deploy-mcp-server-nextjs-coolify).
