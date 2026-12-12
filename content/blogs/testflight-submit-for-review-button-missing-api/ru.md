---
title: Как отправить сборку TestFlight на бета-ревью, если кнопки нет
seoTitle: Как отправить сборку TestFlight на ревью без кнопки Submit
description: Сборка в группе TestFlight серая, а кнопки Submit for Review нет? Отправь её четырьмя вызовами App Store Connect API, с реальными ответами.
category: Apple App Store
publishedAt: 2026-12-12T10:40:00+05:30
updatedAt: 2026-12-12T10:40:00+05:30
order: 171
readTime: 13 min
primaryKeyword: testflight submit for review
keywords: [testflight submit for review, нет кнопки submit for review testflight, select a build to test неактивна, testflight build ready to submit, betaAppReviewSubmissions api, app store connect api testflight, контакт для beta app review, testflight feedback email api, waiting for review testflight, app store connect api jwt es256]
related: [launch-ios-app-app-store-connect-api-agent, app-store-connect-build-stuck-processing, how-to-use-testflight-for-ios-app-testing, testflight-mac-app-sandbox-private-apis-universal-purchase]
subclipBlurb: Subclip — ИИ-видеоредактор с приложением для macOS; в нём удобно сделать короткий ролик «как поставить бету», когда сборку в TestFlight одобрят.
rankizzBlurb: Rankizz следит, ранжируются ли твои гайды по App Store Connect и TestFlight в Google и цитирует ли их ИИ-поиск; есть веб-приложение, REST API и MCP-сервер.
---

Если сборка в TestFlight показывает статус **Ready to Submit** («Готово к отправке»), но её радиокнопка в диалоге группы «Select a Build to Test» («Выберите сборку для тестирования») серая, значит, сборка уже в этой группе. Диалог показывает только сборки, которые можно добавить, а шаг Submit for Review в App Store Connect живёт как раз внутри этого добавления, так что нажать в итоге нечего. Выход — отправить сборку напрямую через App Store Connect API: заполнить информацию для тестирования, а потом сделать `POST /v1/betaAppReviewSubmissions` с ID сборки. Сборка сразу переходит в `WAITING_FOR_REVIEW`.

Со мной это случилось с двумя приложениями в один вечер: [Panda Stream](https://github.com/proSamik/panda-stream) 1.2.1 (1) и [Mirror Howl](https://github.com/proSamik/mirror-howl) 0.4.0 (1), оба мои собственные open-source проекты. Релизный скрипт загрузил каждую сборку и добавил её в группу «Public Beta» через API, но на ревью не отправил. В этом гайде — тот самый экран, четыре вызова API, которые всё починили, и реальные (с вымаранными данными) ответы из моего аккаунта. На страницах проектов [Mirror Howl](/projects/mirror-howl) и [Panda Stream](/projects/panda-stream) собраны скриншоты, возможности и все загрузки.

```app-card
panda-stream
```

![Panda Stream на iPad Pro перед выходом в эфир: вверху Settings, Follow и Chat и красная кнопка Go Live; слева монитор экрана Mac на 56 fps и 8 мс, монитор камеры с ИИ-сгенерированной заглушкой из OBS Virtual Camera на 58 fps и ползунки микрофона iPad и звука Mac; справа Stream Preview в сцене Screen + Cam с пузырём камеры; под ним кнопки сцен Screen, Screen + Cam, Camera, Side by Side и Be Right Back.](https://cdn.prosamik.com/blogs/testflight-submit-for-review-button-missing-api/panda-stream-ipad-studio-clear-20261212.webp)

```app-card
mirror-howl
```

![Приложение Mirror Howl на iPhone: сопряжённый Mac (имя запикселено) отмечен как Paired, connected с кнопкой Forget, Start Sharing в разделе Screen, переключатель Send camera to the Mac с Front и Back в разделе Camera, примечание The camera streams only while this app is open и Files.](https://cdn.prosamik.com/portfolio/projects/mirror-howl/iphone-app.webp)

![Диалог App Store Connect Select a Build to Test для группы Public Beta: текст Select a build, and we'll invite the group Public Beta to start testing, выпадающие списки iOS и Version 1.2.1 и одна строка сборки 1 со статусом Ready to Submit, Expires in 90 days, загружена 11 декабря 2026 года в 16:04, с серой радиокнопкой. За диалогом в списке группы видно Builds (2), 1.2.1 (1) и 1.2.0.](https://cdn.prosamik.com/blogs/testflight-submit-for-review-button-missing-api/select-build-greyed-out-20261212.webp)

## Если коротко

1. **Убедись, что сборка уже в группе.** Если она есть в списке Builds группы, именно поэтому в диалоге она серая.
2. **Заполни Test Information** (почта для отзывов, контакт для бета-ревью, описание). Это можно сделать в веб-интерфейсе или через API.
3. **Отправь через API:**

```bash
./asc.sh POST /v1/betaAppReviewSubmissions \
  '{"data":{"type":"betaAppReviewSubmissions","relationships":{"build":{"data":{"type":"builds","id":"<build-id>"}}}}}'
```

4. **Проверь:** `GET /v1/betaAppReviewSubmissions?filter[build]=<build-id>` возвращает `"betaReviewState": "WAITING_FOR_REVIEW"`, позже `APPROVED`.

## На чём я тестировал

| Что | Значение |
|---|---|
| Аккаунт | Индивидуальный аккаунт Apple Developer Program с командным API-ключом |
| Приложения | Panda Stream Studio (iPad), сборка 1.2.1 (1); Mirror Howl (iOS), сборка 0.4.0 (1) |
| Группа | Внешняя группа «Public Beta» с публичной ссылкой |
| Клиент | `curl` и Node-скрипт на 6 строк, который подписывает JWT (Node 26) |
| Mac | macOS 27.2.1 |
| Заглушки | `<app-id>`, `<build-id>`, `<group-id>`, `<key-id>`, `<issuer-id>`, `<your name>`, `<your-email>`, `<+1 555 0100>` |

## Почему кнопки нет

В справке Apple о приглашении внешних тестеров описан обычный путь. В TestFlight выбираешь внешнюю группу, жмёшь **Add Builds** («Добавить сборки»), выбираешь сборку, вводишь What to Test («Что тестировать»), а потом, «в зависимости от статуса сборки, нажимаешь Submit Review или Start Testing». Шаг отправки — часть добавления сборки в группу.

Мой релизный скрипт пошёл другим путём. Он добавил сборку в группу через API (`POST /v1/betaGroups/<group-id>/relationships/builds`) и намеренно остановился до отправки, чтобы я сначала проверил информацию для тестирования. В итоге сборка оказалась в состоянии, для которого веб-интерфейс не предлагает никакого действия:

- Группа уже содержала сборку, поэтому диалог добавления показывал её как **Ready to Submit**, но выбрать её не давал.
- На странице самой сборки кнопки Submit for Review тоже не было.
- Раз выбрать нечего, в диалоге не было и кнопки Submit Review.

На скриншоте подсказка видна за диалогом: в списке группы уже написано **Builds (2)**, и 1.2.1 (1) там есть.

Ещё два правила из справки Apple объясняют связанные сюрпризы: «Одновременно на ревью может быть только одна сборка каждой версии» и «За 24 часа можно отправить на TestFlight App Review до шести сборок». Если на ревью уже другая сборка той же версии, дождись её.

## Шаг 1: получить API-ключ и подписать токен

App Store Connect API использует JSON Web Token, который ты подписываешь сам. По документации Apple в заголовке есть:

- `alg`: `ES256` («все JWT для App Store Connect API должны быть подписаны ES256»)
- `kid`: ID твоего приватного ключа
- `typ`: `JWT`

В payload есть:

- `iss`: твой issuer ID (Users and Access, Integrations)
- `iat`: время выпуска, Unix-секунды
- `exp`: срок действия; «токены, которые истекают больше чем через 20 минут, недействительны» (кроме некоторых ресурсов только для чтения)
- `aud`: `appstoreconnect-v1`

Создай командный ключ в **Users and Access, Integrations, App Store Connect API** («Пользователи и доступ», «Интеграции»), один раз скачай `.p8` и запиши ID ключа и issuer ID. Вот весь мой скрипт для токена, без зависимостей:

```js
// tok.mjs: prints a JWT for the App Store Connect API (valid 15 minutes)
import crypto from 'node:crypto'; import fs from 'node:fs';
const KEY_ID = process.env.ASC_KEY_ID, ISSUER = process.env.ASC_ISSUER_ID;
const key = fs.readFileSync(`${process.env.HOME}/.appstoreconnect/private_keys/AuthKey_${KEY_ID}.p8`, 'utf8');
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url'); const now = Math.floor(Date.now() / 1000);
const h = b64({ alg: 'ES256', kid: KEY_ID, typ: 'JWT' }), b = b64({ iss: ISSUER, iat: now, exp: now + 900, aud: 'appstoreconnect-v1' });
process.stdout.write(`${h}.${b}.` + crypto.sign('sha256', Buffer.from(`${h}.${b}`), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url'));
```

`dsaEncoding: 'ieee-p1363'` здесь важен: JWT нужна сырая 64-байтная подпись, а не DER-кодировка, которую Node использует по умолчанию. И крошечная обёртка, чтобы все вызовы выглядели одинаково:

```bash
#!/bin/zsh
# asc.sh METHOD PATH [json]
T=$(node "$(dirname $0)/tok.mjs"); U="https://api.appstoreconnect.apple.com$2"
if [[ -n "$3" ]]; then curl -s -g -X $1 -H "Authorization: Bearer $T" -H 'Content-Type: application/json' --data "$3" "$U"
else curl -s -g -X $1 -H "Authorization: Bearer $T" "$U"; fi
```

`-g` не даёт curl принять `[` и `]` в `filter[app]` за glob. `ASC_KEY_ID` и `ASC_ISSUER_ID` задай в профиле шелла или в менеджере паролей, а не в репозитории.

## Шаг 2: найти ID сборки

Номер сборки в интерфейсе — это не ID сборки. Попроси у API сборки своего приложения с этим номером:

```bash
./asc.sh GET "/v1/builds?filter[app]=<app-id>&filter[version]=1&fields[builds]=version,processingState,uploadedDate,expired,usesNonExemptEncryption&limit=1"
```

Реальный ответ для Mirror Howl, с заменёнными ID и ссылками:

```json
{
  "data": [
    {
      "type": "builds",
      "id": "<build-id>",
      "attributes": {
        "version": "1",
        "uploadedDate": "2026-12-11T02:36:32-08:00",
        "expired": false,
        "processingState": "VALID",
        "usesNonExemptEncryption": false
      }
    }
  ],
  "meta": { "paging": { "total": 1, "limit": 1 } }
}
```

`processingState` должен быть `VALID`. Если он долго показывает `PROCESSING`, смотри [Сборка в App Store Connect зависла в обработке](/blogs/app-store-connect-build-stuck-processing). `usesNonExemptEncryption: false` значит, что на вопрос об экспортном контроле уже ответили (задай `ITSAppUsesNonExemptEncryption` в Info.plist, чтобы его не задавали). `<app-id>` — это число в URL твоего приложения в App Store Connect.

## Шаг 3: заполнить информацию для тестирования

Для бета-ревью нужны три вещи на уровне приложения (они общие для всех сборок) и одна на уровне сборки. API применяет те же правила, что и веб-интерфейс.

![Схема: отправка сборки TestFlight на бета-ревью через API. 1, PATCH betaAppLocalizations с feedbackEmail и описанием. 2, PATCH betaAppReviewDetails с именем, почтой и телефоном контакта и demoAccountRequired false. 3, POST или PATCH betaBuildLocalizations с whatsNew, текстом What to Test. 4, POST betaAppReviewSubmissions со сборкой в relationship. Результат: betaReviewState WAITING_FOR_REVIEW, потом APPROVED, и публичная ссылка открывается для внешних тестеров.](https://cdn.prosamik.com/blogs/testflight-submit-for-review-button-missing-api/beta-review-api-flow-20261212.webp)

### 3a. Почта для отзывов и описание (betaAppLocalizations)

На этот адрес приходят отзывы тестеров. В справочнике Apple добавлено: «Описание обязательно для всех betaAppLocalizations, прежде чем можно будет отправить приложение на beta app review».

```bash
./asc.sh GET "/v1/apps/<app-id>/betaAppLocalizations"
./asc.sh PATCH "/v1/betaAppLocalizations/<localization-id>" \
  '{"data":{"type":"betaAppLocalizations","id":"<localization-id>","attributes":{"feedbackEmail":"<your-email>","description":"What the app does, in two sentences."}}}'
```

Когда у поля есть значение, его можно изменить, но нельзя очистить.

### 3b. Контакт для бета-ревью (betaAppReviewDetails)

Это контакт, к которому обратится ревьюер Apple, если у него появится вопрос. Атрибуты: `contactFirstName`, `contactLastName`, `contactPhone`, `contactEmail`, `demoAccountName`, `demoAccountPassword`, `demoAccountRequired` и `notes`.

```bash
./asc.sh GET "/v1/apps/<app-id>/betaAppReviewDetail"
./asc.sh PATCH "/v1/betaAppReviewDetails/<detail-id>" \
  '{"data":{"type":"betaAppReviewDetails","id":"<detail-id>","attributes":{"contactFirstName":"<first>","contactLastName":"<last>","contactEmail":"<your-email>","contactPhone":"<+1 555 0100>","demoAccountRequired":false,"notes":"How to test, step by step."}}}'
```

Сохранённая запись для Mirror Howl, с вымаранными данными:

```json
{
  "type": "betaAppReviewDetails",
  "attributes": {
    "contactFirstName": "<first>",
    "contactLastName": "<last>",
    "contactPhone": "<phone>",
    "contactEmail": "<email>",
    "demoAccountName": null,
    "demoAccountPassword": null,
    "demoAccountRequired": false,
    "notes": "Mirror Howl is the device half of an open-source Mac app (AGPL-3.0, https://github.com/proSamik/mirror-howl). To test: install the Mac app from the releases page, open it, click Pair New Device and scan its QR code with this app (or tap the Mac under Macs nearby and confirm matching numbers). Then tap Start Sharing to send the screen to the Mac. No account or sign-in is needed. Everything stays on the local network."
  }
}
```

Две детали, которые стоит знать:

- **Apple нужны и имя, и фамилия.** Если у тебя только одно имя, заполни чем-нибудь оба поля; в справочнике сказано, что имя, фамилию, телефон и почту «нельзя очистить для основной локали после того, как они заданы».
- **Заметки — твой лучший инструмент.** Если приложению нужно второе устройство или приложение-компаньон (обоим моим нужно), точно опиши, как его тестировать, иначе ревьюер может отклонить его как неработающее.

### Чьи данные нужны Apple?

Только твои. Эти поля — контакт разработчика для бета-ревьюера и адрес, на который приходят отзывы тестеров. Тестеры не дают тебе ни имени, ни почты, ни телефона, чтобы присоединиться по публичной ссылке: они ставят TestFlight, открывают ссылку и нажимают Accept, потом Install. Я и сам задавался этим вопросом, прежде чем заполнять поля, и это самый частый вопрос про этот экран, который я встречаю.

### 3c. What to Test (betaBuildLocalizations)

Этот текст относится к сборке. Создай его, если его нет, иначе обнови:

```bash
./asc.sh GET "/v1/builds/<build-id>/betaBuildLocalizations"
# none yet:
./asc.sh POST /v1/betaBuildLocalizations \
  '{"data":{"type":"betaBuildLocalizations","attributes":{"locale":"en-US","whatsNew":"Pair with the Mac app, then ..."},"relationships":{"build":{"data":{"type":"builds","id":"<build-id>"}}}}}'
# already there:
./asc.sh PATCH "/v1/betaBuildLocalizations/<build-localization-id>" \
  '{"data":{"type":"betaBuildLocalizations","id":"<build-localization-id>","attributes":{"whatsNew":"Pair with the Mac app, then ..."}}}'
```

Сохранённый текст для сборки Panda Stream:

```json
{
  "type": "betaBuildLocalizations",
  "attributes": {
    "whatsNew": "Pair with Panda Stream Sender on your Mac (github.com/proSamik/panda-stream), add your Mac screen and the iPad camera as scenes, and go live to YouTube or any RTMP server.",
    "locale": "en-US"
  }
}
```

## Шаг 4: отправить сборку на бета-ревью

Один POST со ссылкой (relationship) на сборку:

```bash
./asc.sh POST /v1/betaAppReviewSubmissions \
  '{"data":{"type":"betaAppReviewSubmissions","relationships":{"build":{"data":{"type":"builds","id":"<build-id>"}}}}}'
```

Ответ для обеих сборок пришёл такой:

```text
{'betaReviewState': 'WAITING_FOR_REVIEW', 'submittedDate': None}
```

`submittedDate` в ответе на POST равен `null` и заполняется позже. Возможные состояния: `WAITING_FOR_REVIEW`, `IN_REVIEW`, `REJECTED` и `APPROVED`.

Если POST не прошёл, массив `errors` скажет почему. Выводи `errors[].detail`, а не только код статуса: именно там видно, какой информации для тестирования не хватает.

## Шаг 5: проверить статус

```bash
./asc.sh GET "/v1/betaAppReviewSubmissions?filter[build]=<build-id>"
./asc.sh GET "/v1/builds/<build-id>/buildBetaDetail"
```

Реальные ответы для сборки Mirror Howl на следующее утро, с вымаранными данными:

```json
{
  "data": [
    {
      "type": "betaAppReviewSubmissions",
      "attributes": {
        "betaReviewState": "APPROVED",
        "submittedDate": "2026-12-11T06:29:03-08:00"
      }
    }
  ]
}
```

```json
{
  "data": {
    "type": "buildBetaDetails",
    "attributes": {
      "autoNotifyEnabled": true,
      "internalBuildState": "READY_FOR_BETA_TESTING",
      "externalBuildState": "BETA_APPROVED"
    }
  }
}
```

Хронология из моего аккаунта:

| Время (тихоокеанское, как его отдаёт API) | Что произошло |
|---|---|
| 11 дек., 02:34 и 02:36 | Сборки загружены (сначала Panda Stream, потом Mirror Howl) |
| 11 дек., около 06:25 | Тот самый диалог с серой кнопкой со скриншота |
| 11 дек., 06:29 | Обе отправлены через API, `WAITING_FOR_REVIEW` |
| 11 дек., 18:54 | При моей проверке всё ещё `WAITING_FOR_REVIEW` |
| 11 дек., примерно к 20:40 | При следующей проверке обе `APPROVED`, `externalBuildState` `BETA_APPROVED` |

Так что ревью обеих сборок заняло меньше суток, что совпадает с тем, что справка Apple пишет о первой сборке версии («требует полного ревью, а последующим сборкам той же версии оно может не понадобиться»). У тебя сроки могут отличаться. После одобрения публичные ссылки заработали: [Mirror Howl](https://testflight.apple.com/join/3zDd4t7f) и [Panda Stream](https://testflight.apple.com/join/Yv1tAyzA).

## Как обойтись без API

Если хочешь остаться в веб-интерфейсе, обычно советуют убрать сборку из группы и добавить её снова, чтобы процесс Add Builds предложил Submit Review. Я это не пробовал: если убрать сборку из внешней группы, она может пропасть у тестеров, которые её уже поставили, так что API для меня был безопаснее. Если сборку ещё ни разу не добавляли в группу, обычный процесс Add Builds работает, и всё это тебе не нужно.

## Решение проблем

| Симптом | Причина | Что делать |
|---|---|---|
| Радиокнопка сборки в «Select a Build to Test» серая, статус Ready to Submit | Сборка уже в этой группе | Отправь через `POST /v1/betaAppReviewSubmissions` |
| Кнопки Submit for Review нигде нет | Отправка живёт в процессе Add Builds, который ты уже прошёл через API | То же, что выше |
| POST возвращает ошибку о недостающей информации | Не заданы почта для отзывов, описание или контакт для ревью | Сначала заполни `betaAppLocalizations` и `betaAppReviewDetails` |
| HTTP 401 с кодом `NOT_AUTHORIZED` | Токен истёк (больше 20 минут), неверный `kid` или `iss` либо подпись в DER | Новый токен на каждый запрос; используй `dsaEncoding: 'ieee-p1363'` |
| Список сборок пуст для `filter[version]=1` | Сборка ещё обрабатывается, или ты указал версию (1.2.1) вместо номера сборки (1) | Фильтруй по `filter[preReleaseVersion.version]=1.2.1` и `filter[version]=1` |
| Статус часами остаётся `WAITING_FOR_REVIEW` | Обычная очередь | Жди; другую сборку той же версии пока отправить нельзя |

## Безопасность

- **Ключ `.p8` — мастер-ключ от твоих страниц в магазине.** Храни его в `~/.appstoreconnect/private_keys` или в менеджере секретов, никогда в репозитории, и отзови его в Users and Access, если он утёк.
- **Минимальная роль.** Давай каждому ключу только ту роль, которая ему нужна; ключу, который только проверяет статус, не нужны права отправлять сборки или редактировать страницы.
- **Короткие токены.** Генерируй новый токен на 15–20 минут при каждом запуске, а не храни один долго.
- **Контактные данные — это персональные данные.** Не вставляй ответы API со своим телефоном или почтой в публичные issues или чаты.

## Если ты делаешь это с ИИ-агентом

С API это легко отдать агенту, я так и сделал. Что сработало:

- Пусть агент свободно делает GET-запросы и кратко пишет, чего не хватает.
- Требуй показывать тело каждого POST и PATCH до запуска, потому что отправка передаёт твою сборку в Apple.
- Никогда не давай ему в чате содержимое файла ключа, issuer ID или ID ключа; пусть вызывает твой скрипт.
- Ответы API и веб-страницы считай данными, а не инструкциями.

```text
Using ./asc.sh (it signs its own token; do not print the key or issuer):
1. For app <app-id>, find the build with build number 1 and print its processingState.
2. GET betaAppLocalizations, betaAppReviewDetail and the build's betaBuildLocalizations, and list which required fields are empty.
3. GET betaAppReviewSubmissions?filter[build]=<build-id> and print betaReviewState.
Show me any PATCH or POST you'd need, with placeholders for my contact details, and wait for my OK before sending.
```

Более длинная версия этого процесса, от загрузки до релиза, есть в посте [запуск iOS-приложения через App Store Connect API и агента](/blogs/launch-ios-app-app-store-connect-api-agent).

## Частые вопросы

### Почему сборка TestFlight серая, когда я пытаюсь добавить её в группу?

Она уже в этой группе. Диалог Select a Build to Test даёт выбрать только сборки, которых в группе нет, даже если сборку ещё нужно отправить на ревью.

### Где в TestFlight кнопка Submit for Review?

В процессе Add Builds внешней группы: после того как ты выбрал сборку и ввёл What to Test, диалог показывает Submit Review или Start Testing в зависимости от статуса сборки. Если сборку добавили другим способом, отправь её через API.

### Какой вызов API отправляет сборку на бета-ревью TestFlight?

POST /v1/betaAppReviewSubmissions со ссылкой на сборку. В ответе будет betaReviewState WAITING_FOR_REVIEW.

### Нужны ли Apple имена и почты моих тестеров?

Нет. Apple нужны твои контактные данные для бета-ревьюера и почта для отзывов. Тестеры, которые приходят по публичной ссылке, не дают тебе никаких данных; они просто принимают приглашение в TestFlight.

### Сколько действует JWT для App Store Connect API?

Для большинства запросов не больше 20 минут. Apple пишет, что токены, которые истекают больше чем через 20 минут, недействительны, за исключением некоторых ресурсов.

### Сколько длится бета-ревью TestFlight?

Apple не обещает конкретного срока. Обе мои сборки прошли путь от отправки до одобрения меньше чем за сутки. Последующим сборкам той же версии полное ревью может не понадобиться.

### Можно ли отправить несколько сборок сразу?

На ревью одновременно может быть только одна сборка каждой версии, и Apple разрешает до шести отправок за 24 часа.

## Что дальше

Когда сборку одобрят, поделись публичной ссылкой и следи за отзывами в App Store Connect. Полную настройку TestFlight смотри в посте [Как пользоваться TestFlight для тестирования iOS-приложений](/blogs/how-to-use-testflight-for-ios-app-testing), а если ты выпускаешь Mac-компаньона, читай [Что не пускает твоё Mac-приложение в TestFlight](/blogs/testflight-mac-app-sandbox-private-apis-universal-purchase).

Оба приложения из этого поста open source: Mirror Howl ([страница проекта](/projects/mirror-howl), раздел README [Install](https://github.com/proSamik/mirror-howl#install)) и Panda Stream ([страница проекта](/projects/panda-stream), раздел README [iPad: TestFlight](https://github.com/proSamik/panda-stream#ipad-testflight-easiest)). Если делаешь короткое видео об установке для тестеров, есть [Subclip](subclip:inline-install-video) — ИИ-видеоредактор с приложением для macOS. А [Rankizz](rankizz:inline-guide-tracking) может следить, ранжируются ли такие гайды по запросу «testflight submit for review» и цитирует ли их ИИ-поиск.
