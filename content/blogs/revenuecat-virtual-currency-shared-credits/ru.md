---
title: Как поделить один баланс кредитов между двумя iOS-приложениями и сайтом через RevenueCat Virtual Currency
seoTitle: Общие кредиты в iOS-приложениях: RevenueCat
description: Один баланс кредитов на два iOS-приложения и сайт через RevenueCat virtual currency: один проект, гранты по приложениям, маппинг вебхука, правки в rc CLI.
category: Apple App Store
publishedAt: 2026-12-01T02:12:45+05:30
updatedAt: 2026-12-01T03:20:33+05:30
order: 94
readTime: 15 min
primaryKeyword: revenuecat virtual currency
keywords: [revenuecat virtual currency, revenuecat cli, общие кредиты в приложениях, revenuecat несколько приложений один проект, revenuecat вебхук кредиты, virtual_currency_transaction webhook, revenuecat product grants, revenuecat test store]
related: [price-in-app-credit-passes-apple-cut, revenuecat-mcp-server-setup-paywalls-swiftui, revenuecat-tutorial-for-ios-dashboard-setup, build-video-editor-app-iphone-swiftui]
subclipBlurb: AI Video Editor и Viral Captions от Subclip работают в одном проекте RevenueCat именно так: кредиты, купленные в любом из iPhone-приложений или на сайте, попадают на один аккаунт Subclip.
rankizzBlurb: Rankizz отслеживает, как гайды для разработчиков вроде этого ранжируются и попадают в цитаты ИИ-поиска: веб-приложение, REST API и MCP.
---

После этого гайда два iPhone-приложения и сайт продают кредиты в один баланс аккаунта. Пасс из приложения A, пасс из приложения B и тариф с сайта пополняют одни и те же кредиты, а тратить их пользователь может везде, где вошёл в аккаунт. При этом каждое приложение по-прежнему может давать свою сумму за один и тот же тип пасса.

Гайд для разработчиков, у которых несколько приложений на одной системе аккаунтов и которые продают consumable-пассы или пакеты кредитов через RevenueCat. Понадобятся проект RevenueCat, продукты в App Store Connect, сервер с аккаунтами пользователей и эндпоинтом для вебхука, а лучше ещё и `rc` CLI. Это та самая схема, на которой работают AI Video Editor от Subclip и Viral Captions.

![Схема: iPhone-приложение A и iPhone-приложение B отправляют покупки в один проект RevenueCat, где лежат оба приложения из App Store и Test Store, продукты, пакеты, оффер, entitlement premium и виртуальные валюты WEEK_CREDITS, HALF_CREDITS, MONTH_CREDITS и LIFE_CREDITS с продуктовыми грантами (100 единиц = 1 кредит). RevenueCat вызывает вебхук сервера, а тот проверяет заголовок Authorization, обрабатывает события VIRTUAL_CURRENCY_TRANSACTION из встроенных покупок, требует совпадения маппинга продукта и валюты, записывает период действия пасса и начисляет кредиты один раз на каждый ID события в один баланс аккаунта. Собственная оплата на сайте пишет в тот же аккаунт, а приложения читают баланс через GET /billing/access.](https://cdn.prosamik.com/blogs/revenuecat-virtual-currency-shared-credits/shared-credits-architecture-20261201b.webp)

## Почему один проект на оба приложения

Когда я добавлял второе iPhone-приложение, агент положил его в существующий проект RevenueCat рядом с первым. Позже я заметил это и спросил, почему не создан новый проект и не стоит ли его завести. Его ответ убедил меня оставить один:

- **Один баланс кредитов.** Всё, что человек купил в любом из приложений, попадает на его единый аккаунт, и он может войти в любое приложение и потратить это.
- **Ничего не надо перестраивать.** Вебхук, который превращает покупки в кредиты, уже обслуживал оба приложения, как и entitlement, оффер и список клиентов.
- **Один дашборд.** Выручка по обоим приложениям в одном месте, но по-прежнему с фильтром по приложению.
- **Меньше поддержки.** Продукты, гранты и настройки вебхука меняются в одном месте.

Два проекта означали бы копирование каждого продукта, entitlement и оффера, второй вебхук и правки на сервере, чтобы он его принимал. Пока это не задеплоено, покупки в новом приложении не превращались бы в кредиты. Отдельные проекты имеют смысл, когда у приложений разные аккаунты или отдельный биллинг. У меня не так.

Изменил бы я только название: проект всё ещё назывался по первому приложению.

## Короткий ответ

1. Положи все приложения с общими аккаунтами в **один проект RevenueCat** и во всех используй ID своего аккаунта как RevenueCat app user ID.
2. Создай **виртуальную валюту на каждую длительность пасса** (например, для 7 дней, 15 дней, 30 дней и lifetime). Храни суммы в сотых долях (100 единиц = 1 кредит), чтобы работали дробные цены.
3. Дай каждой валюте **продуктовые гранты**: один грант на группу продуктов, которые должны давать одинаковую сумму. Два приложения могут продавать «7-дневный пасс» с разным количеством кредитов в одной валюте.
4. Направь **вебхук** проекта на свой сервер. Обрабатывай события `VIRTUAL_CURRENCY_TRANSACTION` из встроенных покупок, сверяйся с маппингом продукта на валюту и начисляй кредиты один раз на каждый ID события.
5. **Добавь каждый новый ID продукта в серверный маппинг** до релиза. Покупка продукта, которого нет в маппинге, ничего не даст.
6. Тестируй через **Test Store** RevenueCat в debug-сборках и оставь аргумент запуска, который включает настоящую песочницу App Store.

## На чём я это запускал

| Что | Значение |
|---|---|
| Приложения | Два iPhone-приложения (SwiftUI) и приложение Test Store в одном проекте RevenueCat |
| Типы пассов | Consumable 7-Day, 15-Day, 30-Day; non-consumable Lifetime |
| Кредиты | Виртуальные валюты `WEEK_CREDITS`, `HALF_CREDITS`, `MONTH_CREDITS`, `LIFE_CREDITS` (плюс снятая с продажи валюта дневного пасса) |
| Сервер | Next.js с Better Auth, Postgres, маршрут вебхука RevenueCat |
| Инструменты | `rc` CLI (командная строка RevenueCat), которым управляет Claude Code |
| Плейсхолдеры | `<project-id>`, `prod_<id>`, `pkg_<id>`, `app.example.editor` |

## Шаг 1: Везде один и тот же app user ID

Настрой RevenueCat в каждом приложении с ID своего аккаунта, а не с анонимным. Тогда любая покупка принадлежит аккаунту, какое бы приложение её ни совершило.

```swift
// After sign-in. The public SDK key is the only key in the app.
Purchases.configure(withAPIKey: publicSDKKey, appUserID: account.id)
Purchases.shared.attribution.setAttributes(["app": "editor-ios"])
```

После первой покупки клиент должен появиться в RevenueCat под ID твоего аккаунта. Если видишь `$RCAnonymousID:...`, покупка произошла до входа. Мой сервер игнорирует анонимные ID, поэтому требуй вход до показа пейвола.

## Шаг 2: Одна валюта на каждую длительность пасса

Виртуальная валюта — это баланс, который RevenueCat ведёт для каждого клиента и пополняет **продуктовыми грантами**: «когда куплен продукт X, добавь N единиц». Я сделал по одной валюте на длительность пасса, потому что сервер по коду валюты понимает, на сколько действует пасс:

```ts
const PASS_DURATION_MS = {
  WEEK_CREDITS: 7 * DAY,
  HALF_CREDITS: 15 * DAY,
  MONTH_CREDITS: 30 * DAY,
}; // LIFE_CREDITS never expires
```

Когда я добавил 15-Day пасс, это значило новую валюту, созданную через сырую API-команду CLI:

```bash
rc api POST /projects/<project-id>/virtual_currencies --body '{
  "code": "HALF_CREDITS",
  "name": "15-Day Pass Credits",
  "description": "15-Day Pass credits in hundredths; 100 units equals one displayed credit.",
  "product_grants": [
    { "product_ids": ["prod_<editor-15day>", "prod_<test-15day>"], "amount": 18000, "expire_at_cycle_end": false }
  ]
}'
```

В ответ придёт валюта в JSON с `"state":"active"`. `18000` единиц — это 180 кредитов.

## Шаг 3: Своя сумма для каждого приложения через отдельные гранты

После [пересмотра цен на пассы](/blogs/price-in-app-credit-passes-apple-cut) 7-Day пасс нового приложения даёт 90 кредитов, а у старого по-прежнему 250 (суммы для примера, не мои настоящие). Оба — «кредиты 7-дневного пасса», поэтому оба остаются в `WEEK_CREDITS`, как два гранта:

![Схема с примерными суммами: четыре валюты с их продуктовыми грантами. В WEEK_CREDITS 7-Day и тестовый продукт приложения A дают 25000 единиц (250 кредитов), а 7-Day приложения B — 9000 (90). HALF_CREDITS, новая для 15-Day пасса, содержит 15-Day и тестовый продукт приложения B по 18000 (180 кредитов). В MONTH_CREDITS 30-Day и тестовый продукт приложения A дают 25000 (250 кредитов), а 30-Day приложения B — 27000 (270). В LIFE_CREDITS Lifetime обоих приложений и тестовый продукт дают 120000 (1 200 кредитов). Код валюты говорит серверу, сколько действует пасс, а грант говорит RevenueCat, сколько начислить кредитов. Новая длительность пасса получает новую валюту, а другая сумма для одного приложения получает новый грант в той же валюте.](https://cdn.prosamik.com/blogs/revenuecat-virtual-currency-shared-credits/product-grants-per-app-20261201b.webp)

```bash
rc api POST /projects/<project-id>/virtual_currencies/WEEK_CREDITS --body '{
  "product_grants": [
    { "product_ids": ["prod_<appA-7day>", "prod_<test-7day>"], "amount": 25000, "expire_at_cycle_end": false },
    { "product_ids": ["prod_<appB-7day>"], "amount": 9000, "expire_at_cycle_end": false }
  ]
}'
```

**Обновление заменяет весь список грантов.** Сначала прочитай текущие гранты (`rc api GET /projects/<project-id>/virtual_currencies`), добавь своё изменение и отправь всё обратно. Если отправить только новый грант, продукты другого приложения перестанут начислять кредиты.

Правило, к которому я пришёл: новая **длительность** пасса получает новую валюту, а другая **сумма** для одного приложения получает новый грант внутри той же валюты.

## Шаг 4: Подключи продукты, пакеты и entitlement

Каждый продукт ещё должен лежать в пакете того оффера, который показывает приложение, и быть привязан к entitlement. С `rc` это несколько команд:

```bash
P=<project-id>
rc products create --project-id $P --store-id app.example.editor.15daypass \
  --type consumable --app-id <app-B-id> --display-name "15-Day Pass" --json --no-input
rc packages create <offering-id> --project-id $P --lookup-key '$rc_custom_15_day_pass' \
  --display-name "15-Day Pass" --json --no-input
rc packages attach <package-id> prod_<editor-15day> prod_<test-15day> --project-id $P --json --no-input
rc entitlements attach <entitlement-id> prod_<editor-15day> prod_<test-15day> --project-id $P --json --no-input
```

Чтобы убрать продукт из одного приложения, не удаляя пакет, которым пользуются другие, отвяжи его: `rc packages detach <package-id> prod_<old-day-pass> --project-id $P`. Так новое приложение лишилось дневного пасса, а старое продолжило продавать свой.

## Шаг 5: Превращай события вебхука в кредиты на сервере

В RevenueCat добавь вебхук на свой сервер со значением заголовка авторизации. Сервер проверяет его, игнорирует всё, кроме покупок, и доверяет гранту, только когда продукт привязан к той же валюте:

```ts
if (!authorized(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
const event = payload.event;
if (event.type !== "VIRTUAL_CURRENCY_TRANSACTION" || event.source !== "in_app_purchase") {
  return NextResponse.json({ received: true, ignored: true });
}
for (const adj of event.adjustments ?? []) {
  const code = adj.currency?.code;
  if (adj.amount > 0 && passCurrencyForProduct(event.product_id) === code) {
    await recordPassPurchase({ eventId: `${event.id}:${code}`, userId, currencyCode: code, productId: event.product_id });
  }
}
// then grant adj.amount / 100 credits, keyed on `${event.id}:${code}` so a retry can't double-grant
```

Несколько деталей, которые важны:

- **Сравнивай секрет за постоянное время** (`timingSafeEqual`) и отклоняй запрос без заголовка.
- **Игнорируй истечения.** Кредиты в моих приложениях переносятся, поэтому доступ и кредиты добавляет только `source: in_app_purchase`.
- **Обрабатывай возвраты.** Возврат приходит как `CANCELLATION` с причиной `CUSTOMER_SUPPORT` и отрицательной корректировкой валюты. Закрой пасс для этой транзакции, а не удаляй строку, чтобы повторное событие покупки не записало его снова.
- **Делай каждую запись идемпотентной** по ID события. RevenueCat повторяет неудавшиеся доставки.

Маппинг — это обычный список ID продуктов (и `prod_` ID RevenueCat, и идентификаторы магазина) с кодами валют:

```ts
const PASS_PRODUCTS: ReadonlyArray<readonly [string, PassCurrency]> = [
  ["prod_<appB-7day>", "WEEK_CREDITS"],
  ["app.example.editor.7daypass", "WEEK_CREDITS"],
  ["prod_<appB-15day>", "HALF_CREDITS"],
  ["app.example.editor.15daypass", "HALF_CREDITS"],
  // ... every product in every app, plus Test Store products
];
```

Для страховки сервер ещё и сверяет данные: при проверке баланса (не чаще раза в пять минут на пользователя) он запрашивает покупки клиента через REST API RevenueCat и записывает пропущенные. Маппинг ему всё равно нужен, так что от шага 6 это не спасает.

## Шаг 6: Добавь новые продукты в маппинг до релиза

Эту ошибку я действительно допустил. Когда я создал продукты и гранты нового приложения, агент написал: «the server's product-to-pass list needs the new iPhone product IDs, that goes into the same change you'll deploy». Он перечислил строки и так и не добавил их.

Сервер я задеплоил на следующий день, и проверка после деплоя показала, что ID продуктов нового приложения всё ещё нет в файле маппинга. Агент записал их в отчёт, а не в код. Я велел ему внести изменение. До этого пасс, купленный в новом приложении, списал бы деньги с пользователя, RevenueCat выдал бы валюту, а мой сервер проигнорировал бы это, потому что продукта нет в списке. Исправление — восемь строк в файле маппинга и деплой.

С тех пор мой чек-лист для любого нового продукта такой:

1. Продукт в App Store Connect.
2. Продукт в RevenueCat, в пакете и в entitlement.
3. Продукт в гранте валюты с правильной суммой.
4. **ID продукта и идентификатор магазина в серверном маппинге, задеплоено.**
5. Покупка в песочнице, при которой кредиты приходят.

## Шаг 7: Тестируй через Test Store, потом через песочницу

Test Store в RevenueCat позволяет тестировать покупки без App Store Connect: появляется диалог покупки, деньги не списываются. Debug-сборки используют ключ Test Store, а release — ключ App Store, плюс аргумент запуска, который включает настоящую песочницу в debug:

```swift
private static var apiKey: String {
    #if DEBUG
    if !ProcessInfo.processInfo.arguments.contains("-appStoreSandbox") { return testStorePublicKey }
    #endif
    return appStorePublicKey
}
```

Продукты Test Store — отдельные продукты, поэтому им нужны свои гранты и свои строки в серверном маппинге (поэтому на схемах в каждом гранте указан «тестовый продукт»). После покупки перечитай баланс с сервера несколько раз, потому что вебхук приходит чуть позже.

## Что пошло не так сначала

| Симптом | Причина | Решение |
|---|---|---|
| `http_error: upstream returned a non-JSON HTTP 405 response (Method Not Allowed)` | Обновлял валюту через `rc api PATCH` | Отправь `POST` на тот же путь валюты |
| Ошибки разбора JSON, потом `rc api --help` | Использовал `--data` для тела запроса | `rc api` принимает `--body` (строку JSON, `@file` или `@-` для stdin) |
| `parameter_error: '' is too short` | В zsh `set -- $pair` не делит строку на слова, поэтому ID пакета был пустым | Используй `set -- ${=pair}` в zsh или массив bash |
| `unknown flag: --product-id` | Угадал флаг для `rc packages attach` | ID передаются позиционно: `rc packages attach <package-id> <product-id>...` |
| `requires at least 2 arg(s), only received 1` | Та же проблема zsh с разбиением на слова | Снова `${=pair}` |
| Пасс, купленный в новом приложении, не добавил бы кредиты | ID продуктов были в отчёте, но не в серверном маппинге, и деплой ушёл без них | Добавь их, задеплой снова и проверь одну покупку в песочнице |
| «Почему нет нового проекта?» | Второе приложение намеренно добавили в проект первого | Один проект на одну систему аккаунтов; переименуй его, если название сбивает с толку |

## Решение проблем

| Симптом | Причина | Решение |
|---|---|---|
| Покупка прошла, кредитов нет | Продукта нет ни в одном гранте валюты | Найди ID продукта в `rc api GET /projects/<project-id>/virtual_currencies` |
| Кредиты начислены в RevenueCat, но не на твоём сервере | Продукта нет в серверном маппинге или не прошла авторизация вебхука | Проверь маппинг и журнал доставки вебхука в RevenueCat |
| Вебхук возвращает 500 «did not map to a user» | Покупка сделана под анонимным app user ID | Настрой RevenueCat с ID аккаунта после входа |
| Пасс другого приложения перестал начислять | Обновление валюты заменило его список грантов | Отправь список грантов целиком, со всеми продуктами каждого приложения |
| Кредиты удвоились | Повторный вебхук обработан дважды | Делай ключом каждой записи ID события плюс валюту |
| Debug-покупки не доходят до песочницы App Store | Debug-сборки используют ключ Test Store | Запускай с `-appStoreSandbox` (или своим аналогом) |

## Безопасность

- **Отдавай в приложение только публичные SDK-ключи.** В приложении лежит публичный ключ RevenueCat, а секрет REST API и секрет вебхука живут на сервере. См. [как не светить секреты в iOS-приложении](/blogs/keep-secrets-out-of-ios-app-ai-coding-agents).
- **Аутентифицируй вебхук.** Проверяй заголовок авторизации за постоянное время и без него отвечай 401.
- **Доверяй маппингу, а не одному событию.** Начисляй пасс, только когда продукт привязан к той же валюте, которую изменило событие.
- **Держи кредиты на сервере.** Приложение читает баланс с твоего сервера и никогда сам его не определяет.
- **Ограничь CLI.** Используй ключ RevenueCat, ограниченный проектом, над которым работает агент.

## Если делаешь это с ИИ-агентом

- **Пусть сначала прочитает состояние.** Продукты, пакеты и валюты нужно вывести до любых изменений, и ещё показать полный список грантов, который он собирается отправить.
- **Пусть показывает деструктивные команды.** Отвязка продуктов, удаление пакетов и замена грантов должны сначала показываться и подтверждаться.
- **Проси его править маппинг, а не описывать.** «Добавь эти строки» и «покажи diff» работает лучше, чем «эти строки нужно добавить».
- **Никогда не вставляй секретные ключи RevenueCat в чат.** Входи в CLI через её собственный процесс авторизации.

```text
Check my RevenueCat setup for shared credits. Read only; don't change anything.
1. With the rc CLI, list the project's apps, products, packages per offering and virtual currencies with their product grants.
2. For every product in an offering, confirm it is in exactly one currency grant and report the amount in credits (units / 100).
3. Open my server's product-to-currency mapping at <path>. Report every RevenueCat product ID or store identifier that is in a grant but missing from the mapping, and every mapped product whose currency differs from its grant.
4. Report anything sold under an anonymous app user ID if the API shows it.
Report each step as OK or the exact problem. Don't change anything else.
```

## Частые вопросы

### Могут ли два iOS-приложения использовать один проект RevenueCat?

Да. Добавь оба приложения из App Store в один проект и используй в обоих один и тот же app user ID (ID твоего аккаунта). Тогда покупки из любого приложения принадлежат одному клиенту.

### Один проект RevenueCat или два для нескольких приложений?

Один, если у приложений общие аккаунты и кредиты. Два — только если аккаунты или биллинг раздельные: два проекта значат дубли продуктов, entitlement и офферов и второй вебхук.

### Может ли одна виртуальная валюта давать разные суммы в разных приложениях?

Да. У валюты есть список продуктовых грантов, у каждого свои ID продуктов и своя сумма. Положи продукты каждого приложения в отдельный грант.

### Как обновить виртуальную валюту через rc CLI?

Используй `rc api POST /projects/<project-id>/virtual_currencies/<CODE> --body '<json>'`. `PATCH` у меня вернул 405. `product_grants` в теле заменяет существующий список, поэтому включай каждый грант.

### Почему покупка не добавила кредиты?

Чаще всего продукта нет в гранте валюты или в серверном маппинге продуктов. Проверь оба места, потом загляни в журнал доставки вебхука в RevenueCat.

### Что такое RevenueCat Test Store?

Магазин RevenueCat для тестирования покупок без App Store Connect: появляется диалог покупки, деньги не списываются. У него свой ключ и свои продукты, которым нужны свои гранты и записи в маппинге.

### Где хранить кредиты: в RevenueCat или на своём сервере?

Баланс может жить в виртуальной валюте RevenueCat, но решать, что даёт покупка и сколько стоит действие, должен твой сервер. Мой сервер записывает каждый пасс и зеркалит кредиты, так что сайт и оба приложения читают с него одно число.

## Что дальше

Сколько кредитов должен давать каждый пасс, читай в [как назначать цены на пассы с кредитами, чтобы не уйти в минус](/blogs/price-in-app-credit-passes-apple-cut). Сами встроенные покупки создаёшь по гайду [настройка приложения в App Store Connect, когда API не справляется](/blogs/app-store-connect-api-iap-territories-browser-fallback). Основы RevenueCat — в [туториале по настройке дашборда RevenueCat](/blogs/revenuecat-tutorial-for-ios-dashboard-setup) и в [гайде по RevenueCat MCP-серверу](/blogs/revenuecat-mcp-server-setup-paywalls-swiftui). Приложения на этой схеме — часть [Subclip](subclip:inline-shared-credits).

Попадает ли такой гайд в выдачу и в ответы ИИ, можно отследить в [Rankizz](rankizz:inline-guide-tracking): он следит за ключевыми словами и цитированием в ИИ-поиске.
