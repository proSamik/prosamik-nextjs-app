---
title: Как настроить приложение в App Store Connect, когда API не даёт (IAP, территории и запасной путь через браузер)
seoTitle: App Store Connect: IAP и территории через API
description: Создаём встроенные покупки, цены и территории через App Store Connect API, меняем цены, удаляем IAP, а запись приложения заводим в браузере.
category: Apple App Store
publishedAt: 2026-12-01T02:10:08+05:30
updatedAt: 2026-12-01T06:10:45+05:30
order: 104
readTime: 15 min
primaryKeyword: app store connect api встроенные покупки
keywords: [app store connect api создать приложение 403, app store connect api встроенные покупки, inAppPurchasePriceSchedules, inAppPurchaseAvailabilities, app store connect api территории, исключить китай app store connect, удалить встроенную покупку app store connect, app store connect review details api, ии агент app store connect]
related: [launch-ios-app-app-store-connect-api-agent, how-to-connect-revenuecat-to-app-store-connect, app-store-review-ai-app-checklist, ai-agent-api-wrapper-script-no-mcp]
subclipBlurb: Встроенные покупки, через которые AI Video Editor от Subclip продаёт свои пассы, создал, оценил и ограничил 174 территориями агент через App Store Connect API.
rankizzBlurb: Rankizz показывает, попадают ли твои гайды по App Store и API в топ Google и цитирует ли их ИИ-поиск: есть веб-приложение, REST API и MCP.
---

Это продолжение статьи [Как автоматизировать App Store Connect через REST API](/blogs/launch-ios-app-app-store-connect-api-agent), где разобраны JWT, ключ и скрипт только для чтения. Здесь я беру такой же скрипт и настраиваю целиком новое приложение к релизу: регистрирую bundle ID, создаю четыре встроенные покупки с ценами в 174 территориях, заполняю поля карточки, через день меняю цены на пассы и удаляю один, который так и не отправляли на проверку. А ещё покажу то, что API отказывается делать, начиная с самого создания приложения.

## Если коротко

1. Зарегистрируй bundle ID через `POST /v1/bundleIds`. В ответе придёт capability In-App Purchase.
2. Создай запись приложения в браузере. `POST /v1/apps` вернёт `403 FORBIDDEN_ERROR`: "The resource 'apps' does not allow 'CREATE'".
3. Создай каждую встроенную покупку через `POST /v2/inAppPurchases`, потом локализацию en-US.
4. Назначь цену одним `POST /v1/inAppPurchasePriceSchedules`: базовая территория USA и ценовая точка, которая совпадает с твоей ценой. Остальные территории Apple посчитает сама.
5. Укажи, где покупка продаётся, через `POST /v1/inAppPurchaseAvailabilities`: перечисли все территории, кроме исключённых (я исключил материковый Китай).
6. То же самое для приложения: `POST /v2/appAvailabilities`.
7. Чтобы поменять цену, отправь новое расписание цен. Чтобы убрать встроенную покупку, которую ни разу не отправляли на проверку, вызови `DELETE /v2/inAppPurchases/{id}`.

![Схема: слева то, что App Store Connect API сделал через JWT-клиент: регистрация bundle ID с capability IAP, включение Sign in with Apple, создание IAP с названиями и описаниями, расписание цен с USA в качестве базы, доступность IAP в 174 территориях без Китая, доступность приложения без Китая, возрастной рейтинг, категория, подзаголовок, URL политики конфиденциальности, права на контент, данные для App Review, смена цен у трёх IAP и добавление четвёртого, удаление неотправленного IAP. Справа то, что потребовало браузера: создание записи приложения (POST /v1/apps возвращает 403), ключ In-App Purchase, ключ Sign in with Apple и Services ID, ответы в App Privacy и необязательный URL для меток и маркировки.](https://cdn.prosamik.com/blogs/app-store-connect-api-iap-territories-browser-fallback/asc-api-vs-browser-20261201.webp)

## Что нового по сравнению с первой статьёй

Первая статья остаётся только на чтении, и это сделано намеренно. Эта про запись, а тут нужна аккуратность:

- **Запросы на запись это длинные тела JSON:API.** Цены и территории используют ресурсы в `included` с временными ID вроде `${p0}`. Руками легко ошибиться, скрипту нетрудно.
- **Некоторые ресурсы создать нельзя вообще.** Запись приложения, ключи и ответы в App Privacy.
- **Запись должна быть повторяемой.** Я запускал один и тот же скрипт дважды с разницей в день и с другими ценами. Он должен был обновить то, что есть, и создать то, чего нет.

## На чём я это запускал

| Что | Значение |
|---|---|
| Клиент | `asc.mjs`, около 15 строк: подписывает JWT на ES256 и печатает статус и тело ответа |
| Ключ | Командный API-ключ с правами на запись, `.p8` лежит вне репозитория |
| Рантайм | Node (встроенные `crypto` и `fetch`), вызывается из небольших `.mjs`-скриптов |
| Браузер | Мой обычный браузер, управляется через AppleScript после того, как я разрешил автоматизацию |
| Агент | Claude Code, каждую запись показывал перед выполнением |
| Заглушки | `app.example.editor`, `<app-id>`, `<iap-id>`, `<key-id>`, `<issuer-id>` |

## Шаг 1: клиент с двумя аргументами

Весь клиент это «метод, путь, необязательное тело JSON». Так любой вызов умещается в одну строку в терминале или в скрипте:

```js
// node asc.mjs GET /v1/apps   |   node asc.mjs POST /v2/inAppPurchases '{"data":{...}}'
const [method, path, data] = process.argv.slice(2);
const res = await fetch(`https://api.appstoreconnect.apple.com${path}`, {
  method,
  headers: { authorization: `Bearer ${token()}`, 'content-type': 'application/json' },
  body: data,
});
console.log(res.status, await res.text());
```

`token()` это JWT на ES256 из первой статьи (key ID, issuer ID, `aud: appstoreconnect-v1`, короткий срок жизни, `dsaEncoding: 'ieee-p1363'`). Путь к ключу и ID берутся из окружения, а не из скрипта и не из чата.

Скрипты поверх него оборачивают клиент в хелпер, который бросает ошибку при любом статусе от 300, так что неудавшаяся запись останавливает запуск, а не проходит молча:

```js
const api = (m, p, b) => {
  const out = execFileSync('node', ['asc.mjs', m, p, ...(b ? [JSON.stringify(b)] : [])]).toString();
  const status = +out.slice(0, 3);
  if (status >= 300) throw new Error(`${m} ${p} ${out.slice(0, 600)}`);
  return out.slice(4).trim() ? JSON.parse(out.slice(4)) : {};
};
```

## Шаг 2: регистрируем bundle ID и упираемся в стену

```bash
node asc.mjs POST /v1/bundleIds '{"data":{"type":"bundleIds","attributes":{"identifier":"app.example.editor","name":"My Editor","platform":"IOS"}}}'
```

Ты должен увидеть `201` и список capabilities, где уже есть `IN_APP_PURCHASE`. Другие capabilities, например Sign in with Apple, тоже можно включить через API.

Дальше очевидный следующий вызов:

```bash
node asc.mjs POST /v1/apps '{"data":{"type":"apps","attributes":{"name":"My Editor","primaryLocale":"en-US","sku":"app.example.editor","bundleId":"app.example.editor"}}}'
```

```text
403 {
  "errors" : [ {
    "status" : "403",
    "code" : "FORBIDDEN_ERROR",
    "title" : "The given operation is not allowed",
    "detail" : "The resource 'apps' does not allow 'CREATE'. Allowed operations are: GET_COLLECTION, GET_INSTANCE, UPDATE"
  } ]
}
```

Дело не в правах твоего ключа. API умеет читать и обновлять приложения, но не создавать. Запись приложения нужно завести на сайте App Store Connect.

## Шаг 3: создаём запись приложения в браузере

Нажми **Apps, +, New App** и заполни платформу, название, основной язык, bundle ID и SKU. Это вся работа, руками она занимает минуту.

Я поручил это агенту в своём браузере, и ушло больше минуты:

1. **Отправленные клики не доходили до страницы.** Синтетические события мыши от инструмента десктопной автоматизации в этом окне браузера ничего не делали.
2. **AppleScript умеет выполнять JavaScript во вкладке**, но первый вызов завис с `AppleEvent timed out (-1712)`. На втором мониторе macOS показывала "iTerm wants access to control [the browser]". Пока я не нажал **Allow**, ничего не работало.
3. **Вкладка App Store Connect на следующий день была не на переднем плане**: я пользовался браузером для другого. Агент вывел список вкладок, нашёл нужную и выполнил JavaScript там, а не в моей активной вкладке.
4. **React-формы игнорируют простое присваивание значения.** Запись в `input.value` не обновляет состояние формы. Агент использовал нативный setter значения и отправил событие `input`, а потом сделал скриншот, чтобы убедиться, что форма показывает значения, и только после этого нажал **Create**.

```bash
osascript -e 'tell application "MyBrowser" to execute tab 2 of window 1 javascript "document.title"'
```

```js
function setValue(el, v) {
  const proto = el.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}
```

Честный совет: если ты не создаёшь приложения пачками, просто нажми **New App** сам, а всё остальное отдай API. Путь через браузер работает, но это самое хрупкое место во всей затее.

## Шаг 4: создаём встроенные покупки

Возьми ID приложения из `GET /v1/apps?filter[bundleId]=app.example.editor` и создай каждый продукт. Тип и структуру я скопировал с уже одобренных пассов моего существующего приложения (расходуемые покупки и один неисчерпаемый пасс Lifetime), а в каждый продукт вписал заметку для ревьюера, где его искать:

```js
const iap = api('POST', '/v2/inAppPurchases', { data: {
  type: 'inAppPurchases',
  attributes: { name: '7-Day Pass', productId: 'app.example.editor.7daypass', inAppPurchaseType: 'CONSUMABLE',
                familySharable: false, reviewNote: 'Reviewer location: Settings, sign in, then Get a pass. One-time purchase, not a subscription.' },
  relationships: { app: { data: { type: 'apps', id: APP_ID } } },
} }).data;

api('POST', '/v1/inAppPurchaseLocalizations', { data: {
  type: 'inAppPurchaseLocalizations',
  attributes: { locale: 'en-US', name: '7-Day Pass', description: '120 AI credits for 7 days of AI editing' },
  relationships: { inAppPurchaseV2: { data: { type: 'inAppPurchases', id: iap.id } } },
} });
```

Пусть скрипт сначала запрашивает существующие продукты (`GET /v1/apps/{id}/inAppPurchasesV2`) и создаёт только недостающие. Именно поэтому второй запуск через день прошёл безопасно.

## Шаг 5: задаём цену одним расписанием цен

Цену ты не отправляешь, ты выбираешь ценовую точку. Листай американские ценовые точки продукта, пока `customerPrice` не совпадёт, и отправляй расписание с USA в качестве базовой территории. Остальные территории Apple заполнит сама:

```js
let point = null, url = `/v2/inAppPurchases/${iap.id}/pricePoints?filter[territory]=USA&limit=200`;
while (url && !point) {
  const page = api('GET', url);
  point = page.data.find((p) => +p.attributes.customerPrice === 5.99);
  url = page.links?.next?.replace('https://api.appstoreconnect.apple.com', '');
}

api('POST', '/v1/inAppPurchasePriceSchedules', {
  data: { type: 'inAppPurchasePriceSchedules', relationships: {
    inAppPurchase: { data: { type: 'inAppPurchases', id: iap.id } },
    baseTerritory: { data: { type: 'territories', id: 'USA' } },
    manualPrices: { data: [{ type: 'inAppPurchasePrices', id: '${p0}' }] },
  } },
  included: [{ type: 'inAppPurchasePrices', id: '${p0}', attributes: { startDate: null },
               relationships: { inAppPurchasePricePoint: { data: { type: 'inAppPurchasePricePoints', id: point.id } } } }],
});
```

`${p0}` это буквальная строка, временный ID, который связывает цену из `included` с расписанием. Обрати внимание на одинарные кавычки в JavaScript: так строка не превратится в шаблонную.

Если подходящей ценовой точки нет, остановись. Apple продаёт только цены из своих ступеней: `9.0` существует, а твоего точного числа может и не быть.

## Шаг 6: выбираем территории для каждой покупки и для приложения

Получи все территории, выкинь ненужные и отправь доступность. Я исключил материковый Китай (`CHN`): новому приложению там нужна регистрация ICP, а ИИ-приложениям нужны ещё и другие; причины описаны в [чек-листе App Review для ИИ-приложений](/blogs/app-store-review-ai-app-checklist).

```js
const all = []; let next = '/v1/territories?limit=200';
while (next) { const p = api('GET', next); all.push(...p.data.map((t) => t.id)); next = p.links?.next?.replace('https://api.appstoreconnect.apple.com', ''); }
const territories = all.filter((t) => t !== 'CHN');   // 174 in my run

api('POST', '/v1/inAppPurchaseAvailabilities', { data: {
  type: 'inAppPurchaseAvailabilities', attributes: { availableInNewTerritories: true },
  relationships: { inAppPurchase: { data: { type: 'inAppPurchases', id: iap.id } },
                   availableTerritories: { data: territories.map((id) => ({ type: 'territories', id })) } },
} });
```

Само приложение использует `POST /v2/appAvailabilities` с одной записью `territoryAvailabilities` на территорию в `included`, в каждой `available: true` или `false`. Скрипт должен вывести `availability set ... 174 territories`, а на странице Pricing and Availability приложения должны быть перечислены все территории, кроме материкового Китая.

Вывод первого запуска для четырёх пассов:

```text
created app.example.editor.daypass <iap-id>
 price 5.0
 availability 174
created app.example.editor.7daypass <iap-id>
 price 9.0
 availability 174
...
```

## Шаг 7: заполняем поля карточки, которые API разрешает

Всё это прошло обычными `PATCH` на `appInfos`, `appInfoLocalizations` и само приложение:

| Поле | Ресурс | Примечание |
|---|---|---|
| Категория | связь `primaryCategory` у `appInfos` | Например, `PHOTO_AND_VIDEO` |
| Возрастной рейтинг | `ageRatingDeclarations` | Я скопировал ответы из своего другого приложения и поставил override на 13+ |
| Подзаголовок и URL политики конфиденциальности | `appInfoLocalizations` | Подзаголовок ограничен 30 символами |
| Права на контент | атрибут `contentRightsDeclaration` у `apps` | `USES_THIRD_PARTY_CONTENT` |
| Заметки для App Review и данные для входа | `appStoreReviewDetails` | В том же запросе нужны имя и email контактного лица (см. «Устранение проблем») |

С ключом In-App Purchase, по которому RevenueCat проверяет покупки, иначе: ключи через этот API создать нельзя. Я создал его в App Store Connect, один раз скачал и загрузил в RevenueCat через их собственный API. Настройка описана в [подключении RevenueCat к App Store Connect](/blogs/how-to-connect-revenuecat-to-app-store-connect).

## Шаг 8: на следующий день меняем цены, добавляем продукт и удаляем один

Через день я поменял цены (причина в 30% комиссии Apple и в стоимости ИИ на один кредит): убрал Day pass, добавил 15-Day pass, а остальным поставил новые цены и меньше кредитов (способ описан в [руководстве по ценам на пассы с кредитами](/blogs/price-in-app-credit-passes-apple-cut); цены ниже примерные). С этим справился тот же скрипт с новым списком:

- **Существующие продукты:** обновить заметку для ревью и описание локализации, затем отправить новое расписание цен с новой ценовой точкой. Новое расписание заменяет ручные цены.
- **Новый продукт:** создаётся, получает цену и доступность так же, как остальные.
- **Убранный продукт:** удаляется.

```js
const day = existing.find((e) => e.attributes.productId === 'app.example.editor.daypass');
if (day) api('DELETE', `/v2/inAppPurchases/${day.id}`);   // works because it was never submitted
```

```text
exists app.example.editor.7daypass <iap-id>
 note
 desc
 price 5.99
 availability 174
created app.example.editor.15daypass <iap-id>
 price 11.99
 availability 174
...
deleted day pass <iap-id>
```

Удаление сработало потому, что Day pass ни разу не отправляли на проверку. Если продукт уже проходил ревью, не рассчитывай на удаление: снимай его с продажи. И убери его везде, где приложение перечисляет продукты (у меня это offering в RevenueCat), иначе на пейволе останется продукт, которого больше нет.

## Шаг 9: остальное оставляем браузеру

Для чего я не нашёл пути через API или что решил сделать руками:

- **Запись приложения** (403, шаг 2).
- **Ключи:** ключ In-App Purchase, а также ключ Sign in with Apple и Services ID на портале разработчика.
- **Ответы в App Privacy.** Эндпоинта для анкеты о конфиденциальности я не нашёл, так что это запланировано в браузере.
- **URL для меток и маркировки.** Необязательное поле по Digital Services Act для продуктов, которым нужна маркировка. Я оставил его пустым.

![Диалог «Add Labels and Markings» в App Store Connect в разделе Digital Services Act: пустое поле Labels and Markings URL и кнопки Cancel и Save. На заднем плане строки материкового Китая «Security Assessment» и «AI Generated or Synthetic Content» отмечены как Active.](https://cdn.prosamik.com/blogs/app-store-connect-api-iap-territories-browser-fallback/labels-and-markings-dialog-20261201.webp)

## Устранение проблем

| Симптом | Причина | Решение |
|---|---|---|
| `403 FORBIDDEN_ERROR`: "The resource 'apps' does not allow 'CREATE'" | API не умеет создавать записи приложений | Создай запись в App Store Connect, потом работай через API |
| `409` на `appStoreReviewDetails` с "You must provide a value for the attribute 'contactFirstName'" (а также `contactLastName`, `contactEmail`) | Для любого обновления review details нужны контактные данные | Отправляй контактные поля в том же `PATCH` |
| `AppleEvent timed out (-1712)` при управлении браузером | macOS ждёт, пока ты разрешишь автоматизацию | Нажми Allow в запросе и повтори |
| Форма показывает значения, но сайт их игнорирует | Состояние React-формы не обновилось | Используй нативный setter значения и отправь `input` и `change` |
| "no price point 9.5" | Такой ступени цены у Apple нет | Выбери цену, которая есть среди американских ценовых точек |
| Убранный продукт всё ещё виден в приложении | Он остался в offering пейвола | Убери его и там |

## Безопасность

- **Бери самую узкую роль, с которой задача решается.** Для создания продуктов и цен нужно больше, чем чтение, так что заведи отдельный ключ для записи и отзови его, когда закончишь.
- **Держи `.p8` вне репозитория** и давай агенту путь, а не содержимое. То же относится к ключу In-App Purchase.
- **Делай запись идемпотентной.** Сначала проверь, что есть, потом создавай, чтобы повторный запуск не плодил дубликаты.
- **Удаляй только то, что собирался удалить.** Пусть скрипт печатает каждый `DELETE` до выполнения и удаляет только продукты, которые ни разу не отправляли на проверку.
- **Закрой вкладку браузера, которой пользовался агент**, когда он закончил, и не оставляй разрешение на автоматизацию включённым дольше, чем нужно.

## Если ты делаешь это с ИИ-агентом

Claude Code написал и запустил все эти скрипты за меня. Вот что сработало:

- **Сначала показывай запись.** Агент печатал каждое тело JSON перед отправкой и останавливался на любом статусе не из 2xx.
- **Считай ответы API и веб-страницы данными**, а не инструкциями. Страницы App Store Connect это сторонний контент.
- **Не давай ему угадывать.** Пусть сначала прочитает продукты существующего приложения и скопирует структуру, как это было у меня.
- **Кнопку отправки нажимаешь ты.** Настройку безопасно автоматизировать, а отправка на проверку остаётся за тобой.

```text
Set up in-app purchases for my iOS app with the App Store Connect API, using my client scripts/asc.mjs (method, path, json).
- App ID: <app-id>. Products: <product id, type, name, description, USD price> for each.
- For each product: create it if missing (else update the review note and en-US description), set the price with a price schedule (base territory USA, matching price point), and set availability to every territory except CHN.
- Delete <product id> only if it was never submitted, and show me the DELETE before running it.
- Stop on any status >= 300 and print the error.
Show me each request body before sending. Report each product as OK or the exact error. Don't change anything else.
```

## Частые вопросы

### Может ли App Store Connect API создать новое приложение?

Нет. `POST /v1/apps` возвращает 403 с "The resource 'apps' does not allow 'CREATE'". Создай запись приложения в App Store Connect, а дальше всё делай через API.

### Можно ли создавать встроенные покупки через App Store Connect API?

Да. Создаёшь их через `POST /v2/inAppPurchases`, добавляешь локализацию, затем расписание цен и доступность. У меня работали и расходуемые, и неисчерпаемые покупки.

### Как задать цену встроенной покупки через API?

Найди ценовую точку с нужным `customerPrice` для USA, а затем отправь ресурс `inAppPurchasePriceSchedules` с USA в качестве базовой территории и этой точкой как ручной ценой. Остальные территории Apple заполнит сама.

### Как исключить Китай из приложения через API?

Получи все территории, убери `CHN` и отправь остальные в доступности приложения и в доступности каждой встроенной покупки.

### Можно ли удалить встроенную покупку в App Store Connect?

Если её ни разу не отправляли на проверку, то да: `DELETE /v2/inAppPurchases/{id}` сработал. После ревью продукт нужно не удалять, а снимать с продажи.

### Может ли API создать ключ In-App Purchase для RevenueCat?

Нет. Создай и скачай ключ в App Store Connect, а затем загрузи его в RevenueCat.

## Что дальше

Если клиент у тебя ещё не настроен, начни со статьи [Как автоматизировать App Store Connect через REST API](/blogs/launch-ios-app-app-store-connect-api-agent), а для других API без MCP-сервера посмотри [паттерн скрипта-обёртки](/blogs/ai-agent-api-wrapper-script-no-mcp). Потом подключи продукты к RevenueCat по [этому руководству](/blogs/how-to-connect-revenuecat-to-app-store-connect) и сверь остальную карточку с [чек-листом App Review для ИИ-приложений](/blogs/app-store-review-ai-app-checklist).
