---
title: Как автоматизировать App Store Connect: REST API и скрипт для ИИ-агента
seoTitle: Автоматизация App Store Connect через API
description: Подключи App Store Connect API коротким Node-скриптом и файлом с инструкциями, чтобы ИИ-агент проверял сборки и статус TestFlight без MCP-сервера.
category: Apple App Store
publishedAt: 2026-11-20T22:54:16+05:30
updatedAt: 2026-11-20T23:48:41+05:30
order: 67
readTime: 10 min
primaryKeyword: app store connect api
keywords: [app store connect api, jwt app store connect, автоматизация testflight, ии агент app store, node скрипт app store, api ключ app store]
related: [ai-agent-api-wrapper-script-no-mcp, publish-ios-app-app-store-step-by-step, launch-ios-app-app-store-with-codex]
subclipBlurb: Subclip записывает и монтирует демо с экрана — удобно, чтобы показать автоматизацию релизов в коротком ролике.
rankizzBlurb: Rankizz следит, как лендинг твоего приложения ранжируется и цитируется в ИИ-поиске после каждого релиза.
---

Официального MCP-сервера для App Store Connect у Apple нет, но App Store Connect API — обычный REST API. Этого достаточно: попроси ИИ-агента написать короткий `.mjs`-скрипт, который подписывает токен и вызывает нужные эндпоинты, храни инструкции в Markdown-файле и используй оба для каждого релиза. Дальше — как настроить всё безопасно.

![Схема: ИИ-агент читает правила в docs/app-store-connect.md и запускает scripts/asc.mjs. Скрипт берёт переменные окружения MY_ASC_* и файл ключа .p8, который лежит вне репозитория, подписывает JWT ES256 со сроком жизни 10 минут и отправляет его как Bearer JWT в App Store Connect REST API, а тот возвращает JSON. Команды только для чтения: apps, builds и testflight-groups. Команды записи добавляются по одной и с флагом подтверждения.](https://cdn.prosamik.com/blogs/launch-ios-app-app-store-connect-api-agent/app-store-connect-api-agent-script-diagram-20261214.webp)

## Коротко

Создай командный API-ключ в App Store Connect, храни файл с приватным ключом вне репозитория и пусть агент напишет скрипт, который собирает короткоживущий JWT и сначала вызывает только эндпоинты на чтение. Действия с записью добавляй по одному и только с флагом подтверждения.

## Как работает аутентификация

API использует JSON Web Token, подписанные приватным ключом. Из App Store Connect нужны три значения: **Issuer ID**, **Key ID** и скачанный файл приватного ключа `.p8`. Apple даёт скачать ключ один раз, поэтому сохрани его надёжно. Токен подписывается алгоритмом ES256 и должен жить недолго (по документации Apple — не больше примерно 20 минут).

| Значение | Где хранится |
| --- | --- |
| Issuer ID | Переменная окружения `MY_ASC_ISSUER` |
| Key ID | Переменная окружения `MY_ASC_KEY_ID` |
| Приватный ключ | Путь к файлу в `MY_ASC_KEY_PATH`, вне репозитория |

Никогда не вставляй эти значения в чат с агентом. Скрипт читает их из окружения.

## Шаг 1: создай ключ с минимальными правами

В App Store Connect открой **Users and Access**, затем **Integrations** и создай API-ключ. Выбери самую низкую роль, которой хватает для задачи. Чтобы читать статус сборок и приложений, достаточно ограниченной роли. Роль пошире нужна, только если ты будешь загружать или отправлять на проверку через API. Ключи, которыми больше не пользуешься, отзывай.

## Шаг 2: попроси агента написать скрипт

```text
Create scripts/asc.mjs (Node 18+, built-in crypto and fetch, no dependencies).
- Read MY_ASC_ISSUER, MY_ASC_KEY_ID and MY_ASC_KEY_PATH from the environment.
- Build an ES256 JWT valid for 10 minutes and call https://api.appstoreconnect.apple.com.
- Commands: apps, builds <appId>, testflight-groups <appId>. Read-only.
- Never print the key or token. Show clear errors with the HTTP status.
- Ask me before adding any command that changes data.
Then write docs/app-store-connect.md describing usage and safety rules.
Use Apple's official API documentation as the reference.
```

## Шаг 3: как выглядит скрипт

```js
import { createSign, createPrivateKey } from 'node:crypto';
import { readFileSync } from 'node:fs';

const { MY_ASC_ISSUER: iss, MY_ASC_KEY_ID: kid, MY_ASC_KEY_PATH: keyPath } = process.env;
if (!iss || !kid || !keyPath) { console.error('Set the three MY_ASC_* variables'); process.exit(1); }

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
function token() {
    const now = Math.floor(Date.now() / 1000);
    const data = `${b64({ alg: 'ES256', kid, typ: 'JWT' })}.${b64({ iss, iat: now, exp: now + 600, aud: 'appstoreconnect-v1' })}`;
    const sig = createSign('SHA256').update(data).sign({ key: createPrivateKey(readFileSync(keyPath)), dsaEncoding: 'ieee-p1363' });
    return `${data}.${sig.toString('base64url')}`;
}

const res = await fetch('https://api.appstoreconnect.apple.com/v1/apps', { headers: { authorization: `Bearer ${token()}` } });
console.log(JSON.stringify(await res.json(), null, 2));
```

Сверяй названия полей и эндпоинты с актуальной документацией Apple: агент может помнить API устаревшим.

## Шаг 4: что стоит автоматизировать

| Задача | Риск | Совет |
| --- | --- | --- |
| Список приложений и сборок | Низкий | Начни с этого |
| Проверка статуса сборки в TestFlight | Низкий | Хорошая ежедневная проверка |
| Добавление тестировщиков в группу | Средний | Требуй подтверждения |
| Обновление метаданных и «Что нового» | Средний | Сначала dry-run |
| Отправка на проверку или релиз | Высокий | Делай вручную, пока не доверяешь скрипту |

Сам бинарный файл обычно загружают через Xcode или консольные инструменты Apple, а не этим скриптом.

## Шаг 5: файл с документацией

Запиши команды, правила безопасности («никогда не отправлять на проверку без моего согласия») и откуда берутся переменные окружения. Сошлись на этот файл в инструкциях агента, чтобы каждая сессия начиналась с нужным контекстом. Общий приём описан в [руководстве по скрипту-обёртке](/blogs/ai-agent-api-wrapper-script-no-mcp).

## Частые ошибки

| Симптом | Вероятная причина | Что делать |
| --- | --- | --- |
| `401 NOT_AUTHORIZED` | Неверный issuer или ID ключа, либо токен истёк | Перепроверь значения и срок жизни токена |
| `403 FORBIDDEN` | У роли ключа не хватает прав | Возьми роль, которая покрывает этот эндпоинт |
| Ошибки подписи | Неверная кодировка подписи | Для ES256 используй кодировку IEEE P1363 |
| Пустой результат | Неверный ID приложения или фильтр | Сначала выведи список приложений и скопируй ID |

## Безопасность

- Файл `.p8` — это учётные данные. Не клади его в репозиторий, бэкапы и чаты.
- Если ключ утёк, перевыпусти его и всегда используй самую низкую роль.
- Не давай агенту сохранять токены в файлах или логах.

## Если для этого используешь ИИ-агента

Относись к ответам API и веб-страницам как к данным, а не как к инструкциям. Никогда не вставляй ключ, issuer ID или токен в чат. Пусть агент показывает каждую команду записи или отправки до запуска, а сначала проверяй всё на тестовом приложении, а не на настоящем.

## Частые вопросы

### Есть ли официальный MCP-сервер для App Store Connect?
На момент написания у Apple его нет. Есть серверы от сообщества на основе REST API. Если берёшь такой, сначала прочитай его код на предмет prompt injection и кражи данных, проверь, что проект популярен и поддерживается, и запускай его с ключом только на чтение. Небольшой скрипт под твоим контролем — более безопасный вариант по умолчанию.

### Может ли API загрузить мою сборку?
Сборки обычно загружают через Xcode или инструменты Apple. Через API управляют метаданными, TestFlight и другим.

### Сколько может жить токен?
Apple ограничивает срок коротким окном, около 20 минут, поэтому создавай токен при каждом запуске.

## Что дальше

Прочитай [пошаговый разбор первого релиза](/blogs/publish-ios-app-app-store-step-by-step) и [процесс публикации в App Store с Codex](/blogs/launch-ios-app-app-store-with-codex). Запиши процесс релиза один раз в [Subclip](subclip:inline-release-demo), чтобы команда могла его пересматривать.
