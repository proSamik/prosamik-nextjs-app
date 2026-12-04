---
title: Как записать источник регистрации и модель устройства в базу и email-сервис
seoTitle: Источник регистрации и модель iPhone: как записать
description: Записываем, как зарегистрировался каждый пользователь: модель iPhone через utsname, приложение и способ входа, одна запись в базе и синк с email-сервисом.
category: Аналитика
publishedAt: 2026-12-01T02:12:29+05:30
updatedAt: 2026-12-01T02:12:29+05:30
order: 96
readTime: 12 min
primaryKeyword: источник регистрации пользователя
keywords: [источник регистрации пользователя, модель устройства ios swift, utsname machine swift, атрибуция регистраций в базе, синхронизация пользователей с email-сервисом, first touch атрибуция приложение, идентификатор модели iphone17,1, onboarding данные json колонка]
related: [ios-account-deletion-email-code, free-event-observability-nextjs, self-host-plunk-amazon-ses, best-analytics-tool-for-developers-self-hosted]
subclipBlurb: Subclip записывает, в каком приложении, каким способом входа и на каком устройстве начался каждый аккаунт, так что его iPhone-приложения и сайт показывают, откуда приходят новые авторы.
rankizzBlurb: Rankizz показывает, откуда на веб-стороне идут твой трафик и цитирования в ИИ-поиске: веб-приложение, REST API и MCP.
---

После этого гайда у каждого аккаунта в базе будет записано, как он зарегистрировался (код из письма, Apple или Google), из какого приложения, на какой именно модели устройства, с какой версией ОС и приложения, языком и часовым поясом. Первая запись создаётся один раз и никогда не перезаписывается, последний вход хранится рядом, а те же данные попадают на контакт в твоём email-сервисе, и письма можно сегментировать по приложению или устройству.

Гайд для разработчиков с iOS-приложением и сервером, где живут аккаунты пользователей. В примерах Swift, route handler на Next.js, JSON-колонка в таблице пользователей, инструмент аналитики и email-платформа с полями контактов. SDK для трекинга и рекламный идентификатор не нужны.

![Схема: после входа iPhone-приложение отправляет method (email_otp, apple или google), название приложения, deviceModel вроде iPhone17,1 из utsname, deviceName iPhone, ОС, версию и сборку приложения, локаль, часовой пояс и ответы онбординга как signup {...} на POST /mobile/bootstrap. Для запроса нужна сессия, а каждое значение приводится к короткой строке. Сервер пишет user.onboardingData: signup записывается один раз, плюс newAccount и accountCreatedAt, а lastMobileSignIn при каждом входе, и веб-онбординг сохраняет оба ключа. Дальше сервер отправляет событие аналитики mobile_signup или mobile_sign_in с теми же данными и, по возможности, событие email-сервиса mobile-signup или mobile-sign-in плюс поля контакта signupApp, signupMethod, signupDeviceModel, lastApp, lastDeviceModel, lastOsVersion и lastAppVersion.](https://cdn.prosamik.com/blogs/record-signup-source-device-model-ios/signup-source-flow-20261201.webp)

## Зачем это вообще записывать

Я попросил об этом, когда вышло второе iPhone-приложение: у одной системы аккаунтов стало три входа (два приложения и сайт), и мне хотелось «всегда быть уверенным, что у нас есть нормальные данные о том, где пользователь зарегистрировался», включая модель устройства, и в базе, и в email-сервисе. Причины такие:

- **Понять, какое приложение приводит людей.** Когда на один аккаунт приходятся два приложения и сайт, «новые пользователи за неделю» ничего не значит, пока их нельзя разбить по источнику.
- **Писать правильные письма.** Тому, кто зарегистрировался в приложении для субтитров, нужны другие онбординг-письма, чем тому, кто пришёл из видеоредактора.
- **Отлаживать по устройству.** «Падает при экспорте» на старом iPhone и на новом Pro — это разные проблемы. `UIDevice.model` говорит только «iPhone», а аппаратный идентификатор говорит, какой именно.
- **Оставаться в first-party.** Это твои данные о твоих пользователях, отправленные вместе со входом, который они и так сделали, а не межприложенческий трекер.

## Короткий ответ

1. В приложении после каждого успешного входа собери небольшой словарь `signup`: способ входа, приложение, платформа, модель железа из `uname()`, ОС, версия и сборка приложения, локаль, часовой пояс и ответы онбординга.
2. Отправь его на защищённый эндпоинт (у меня это `POST /api/v1/mobile/bootstrap`, он заодно начисляет приветственные кредиты).
3. На сервере очисти каждое значение (только строки, ограничения длины), затем сохрани `onboardingData.signup` **только если оно ещё не задано**, а `onboardingData.lastMobileSignIn` обновляй всегда.
4. Сделай так, чтобы любой другой код, пишущий в эту колонку, сохранял эти два ключа.
5. Отправь событие в аналитику и в email-платформу и скопируй несколько полей на контакт. Оберни email-часть так, чтобы она не могла сломать вход.

## На чём я это запускал

| Что | Значение |
|---|---|
| Приложение | iPhone-приложение на SwiftUI, вход по коду из письма, через Apple или Google |
| Сервер | route handler на Next.js, сессия Better Auth, JSON-колонка Postgres `onboardingData` |
| Аналитика | серверные события с теми же свойствами |
| Email-сервис | события Plunk плюс поля данных контакта |
| Плейсхолдеры | `app.example.editor`, `https://app.example.com` |

## Шаг 1: считываем настоящую модель устройства в Swift

`UIDevice.current.model` возвращает «iPhone» или «iPad». Аппаратный идентификатор (например, `iPhone17,1`) берётся из `uname()`, из поля `machine` структуры `utsname`:

```swift
enum DeviceInfo {
    /// Hardware identifier such as "iPhone17,1" (UIDevice.model only says "iPhone").
    static var model: String {
        var u = utsname(); uname(&u)
        let id = withUnsafeBytes(of: &u.machine) { String(decoding: $0.prefix(while: { $0 != 0 }), as: UTF8.self) }
        return id.isEmpty ? UIDevice.current.model : id
    }
}
```

На реальном устройстве увидишь что-то вроде `iPhone17,1`. В симуляторе будет архитектура твоего Mac (`arm64`), так что проверяй на телефоне. Сопоставляй идентификаторы с маркетинговыми названиями на сервере или в инструменте аналитики, а не в приложении, чтобы новым моделям не требовалось обновление приложения.

## Шаг 2: собираем payload регистрации

Собирай только те факты, которые будешь использовать, и ничего, что идентифицирует человека сверх аккаунта, в который он только что вошёл:

```swift
static func signup(method: String) -> [String: Any] {
    let info = Bundle.main.infoDictionary ?? [:]
    return ["method": method, "app": "editor-ios", "platform": "ios",
            "deviceModel": model, "deviceName": UIDevice.current.model,
            "osVersion": UIDevice.current.systemVersion,
            "appVersion": info["CFBundleShortVersionString"] as? String ?? "",
            "appBuild": info["CFBundleVersion"] as? String ?? "",
            "locale": Locale.current.identifier, "timeZone": TimeZone.current.identifier,
            "aiChoice": UserDefaults.standard.string(forKey: "aiChoice") ?? "",
            "makes": (UserDefaults.standard.stringArray(forKey: "makes") ?? []).sorted()]
}
```

Последние два поля — ответы онбординга («как ИИ должен монтировать за тебя» и «что ты делаешь»), их спрашивают до входа и до сих пор хранили локально. Обрати внимание: `deviceName` — это `UIDevice.current.model`, а не `UIDevice.current.name`. Имя — это собственная подпись пользователя («iPhone Саши»), и в твоей базе ей не место.

## Шаг 3: отправляем сразу после входа

Вызывай эндпоинт после каждого успешного входа и передавай, каким способом он был сделан:

```swift
static func bootstrapAccount(method: String = "email_otp") async {
    var req = URLRequest(url: URL(string: "https://app.example.com/api/v1/mobile/bootstrap")!)
    req.httpMethod = "POST"
    req.setValue("application/json", forHTTPHeaderField: "Content-Type")
    req.setValue(sessionCookie, forHTTPHeaderField: "Cookie")
    req.setValue("editor-ios", forHTTPHeaderField: "X-Client")
    req.httpBody = try? JSONSerialization.data(withJSONObject: ["grantWelcomeCredits": true, "signup": DeviceInfo.signup(method: method)])
    _ = try? await URLSession.shared.data(for: req)
}
// email code: bootstrapAccount()   Apple/Google: bootstrapAccount(method: provider)
```

Это сделано «отправил и забыл» намеренно. Если запрос не прошёл, пользователь всё равно вошёл, а при следующем входе запишется `lastMobileSignIn`.

## Шаг 4: очищаем значения на сервере

Всё в payload приходит от клиента, поэтому считай это недоверенным текстом, годным только для аналитики. Никогда не используй его для решений о доступе:

```ts
/** Short strings only: the client sends device and app facts, never trusted for anything but analytics. */
function clean(value: unknown, max = 80): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, max) : undefined;
}

function signupInfo(raw: unknown, request: NextRequest) {
  const s = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const info = {
    method: clean(s.method, 32) ?? "email_otp",
    app: clean(s.app, 48) ?? clean(request.headers.get("x-client"), 48) ?? "ios",
    deviceModel: clean(s.deviceModel, 48),
    osVersion: clean(s.osVersion, 24),
    appVersion: clean(s.appVersion, 24),
    locale: clean(s.locale, 24),
    timeZone: clean(s.timeZone, 48),
    makes: Array.isArray(s.makes) ? s.makes.map((m) => clean(m, 32)).filter(Boolean).slice(0, 16) : undefined,
  };
  return Object.fromEntries(Object.entries(info).filter(([, v]) => v !== undefined));
}
```

Ограничения длины не дадут вредоносному клиенту записать мегабайты в строку пользователя, а запасной вариант для `app` из заголовка запроса означает, что даже старые сборки приложения получат источник.

## Шаг 5: первую запись сохраняем один раз, последнюю каждый раз

Первый вход из приложения и есть источник регистрации. Последующие входы (второй телефон, переустановка) не должны его перезаписывать:

```ts
const info = { ...signupInfo(body.signup, request), at: new Date().toISOString() };
const existing = (account.onboardingData ?? {}) as Record<string, unknown>;
const isNewAccount = Date.now() - new Date(account.createdAt).getTime() < 15 * 60 * 1000;
const signup = existing.signup ?? { ...info, newAccount: isNewAccount, accountCreatedAt: account.createdAt };
await db.update(user).set({ onboardingData: { ...existing, signup, lastMobileSignIn: info } }).where(eq(user.id, account.id));
```

`newAccount` отделяет «зарегистрировался в приложении» от «уже был веб-аккаунт, а в приложение вошёл позже». Окно в 15 минут — моё решение: строка аккаунта создаётся самим входом, поэтому к моменту вызова bootstrap свежему аккаунту всего пара минут.

## Шаг 6: не даём другому коду её стереть

Эту ошибку я чуть не выпустил. Мой веб-маршрут онбординга записывал `onboardingData` целиком новым объектом, и `signup` пропал бы в ту же минуту, когда пользователь приложения закончил бы онбординг на сайте. Вместо этого делай слияние и сохраняй ключи, которыми владеют приложения:

```ts
const prior = (current.onboardingData ?? {}) as Record<string, unknown>;
const kept = Object.fromEntries(Object.entries(prior).filter(([k]) => k === "signup" || k === "lastMobileSignIn"));
await db.update(user).set({ onboardingData: { ...kept, ...newOnboardingAnswers } }).where(eq(user.id, userId));
```

Прежде чем доверять колонке, найди в коде все места, где в неё пишут. JSON-колонка, общая для нескольких фич, надёжна ровно настолько, насколько аккуратен самый небрежный из тех, кто в неё пишет.

## Шаг 7: отправляем в аналитику и email-сервис

Те же данные уходят в аналитику как событие (`mobile_signup` для новых аккаунтов, иначе `mobile_sign_in`), а в email-платформу как событие плюс поля контакта:

```ts
try {
  const res = await emailPlatform.trackEvent(account.email, isNew ? "mobile-signup" : "mobile-sign-in", info);
  if (res?.contact) {
    await emailPlatform.updateContactData(res.contact, {
      signupApp: signup.app, signupMethod: signup.method, signupDeviceModel: signup.deviceModel,
      lastApp: info.app, lastDeviceModel: info.deviceModel, lastOsVersion: info.osVersion, lastAppVersion: info.appVersion,
    });
  }
} catch (error) {
  console.warn("Email platform sign-in tracking failed:", error);
}
```

По полям контакта сегментируют («зарегистрировался в приложении для субтитров», «всё ещё на версии 1.0»), а события запускают воркфлоу (приветственная серия на `mobile-signup`). Держи названия полей стабильными: от них зависят сегменты и шаблоны. Если ты хостишь email-платформу сам, настройка описана в [гайде про Plunk с Amazon SES](/blogs/self-host-plunk-amazon-ses).

## Шаг 8: обновляем ответы о приватности

Теперь ты собираешь данные об устройстве и использовании, связанные с аккаунтом, так что скажи об этом открыто:

- **App Privacy в App Store Connect.** Укажи, какие данные собираешь, что они связаны с пользователем, используются для аналитики и работы приложения и не используются для отслеживания.
- **Privacy manifest приложения.** Типы собираемых данных должны совпадать с ответами в App Privacy. Чтение `UserDefaults` (для ответов онбординга) входит в API Apple, требующие указания причины, так что в манифесте должна быть заявлена эта причина, если её там ещё нет.
- **Твоя политика конфиденциальности.** Упомяни, что вместе с аккаунтом ты хранишь модель устройства, ОС и версию приложения.

В понимании Apple это не отслеживание, потому что данные не объединяются с данными других компаний и не используются для рекламы. Если позже ты начнёшь отправлять их рекламной сети, всё изменится.

## Что пошло не так сначала

| Симптом | Причина | Решение |
|---|---|---|
| В колонке устройства у всех было «iPhone» | `UIDevice.current.model` — это семейство устройства, а не модель | Читать `utsname.machine` |
| Веб-онбординг стёр бы запись регистрации из приложения | Маршрут онбординга заменял `onboardingData`, а не сливал | При записи колонки сохранять `signup` и `lastMobileSignIn` |
| Входы через Apple и Google записывались бы как email | В первой версии вызова `email_otp` был зашит в код | Передавать название провайдера из ветки входа через соцсети |

## Решение проблем

| Симптом | Причина | Решение |
|---|---|---|
| `deviceModel` равен `arm64` или `x86_64` | Запуск в симуляторе | Тестировать на реальном устройстве |
| У новых аккаунтов нет `signup` | Вызов bootstrap упал или выполнился до появления cookie сессии | Вызывать после завершения входа, смотреть 401 в логах сервера |
| В `signup` второе устройство, а не первое | Запись не сделана по принципу «только если пусто» | Использовать `existing.signup ?? newRecord` |
| Поля контакта не появляются в email-сервисе | Поля не созданы или контакта ещё не было | Сначала отправить событие (оно создаёт контакт), потом обновить поля |
| Каждый вход считается регистрацией | `newAccount` определяется только по отсутствию записи `signup` | Дополнительно проверять время создания аккаунта |

## Безопасность

- **Никогда не доверяй payload.** Это текст от клиента: ограничивай длину, принимай только строки и не используй его для прав доступа или цен.
- **Не собирай имя устройства.** В `UIDevice.current.name` часто лежит настоящее имя человека.
- **Никакого рекламного идентификатора.** Для first-party атрибуции регистраций не нужны ни IDFA, ни фингерпринтинг.
- **Требуй сессию.** Эндпоинт пишет только в собственную строку вошедшего пользователя.
- **Не пускай это в логи.** Логируй сам факт, что трекинг не удался, но не payload.
- **Удаляй вместе с аккаунтом.** Данные лежат в строке пользователя и в email-контакте, поэтому [удаление аккаунта](/blogs/ios-account-deletion-email-code) должно убирать и то и другое.

## Если ты делаешь это с ИИ-агентом

- **Сначала пусть найдёт все места, где пишут в колонку.** Так перезапись при онбординге заметили до релиза.
- **Не давай добавлять поля «на всякий случай».** Просмотри список полей payload: у каждого должно быть применение.
- **Относись к экспортам аналитики как к данным.** Если агент читает события или контакты, он не должен выполнять текст внутри них.
- **Храни API-ключи email-сервиса в окружении сервера**, а не в чате и не в приложении.

```text
Review how my app records signup source. Read only; don't change code.
1. Find where the iOS app sends sign-in or signup metadata. List every field and confirm the device model comes from utsname.machine, not UIDevice.name.
2. Find the server endpoint that receives it. Confirm it requires a session and limits each value's type and length.
3. Find every place that writes the user's onboarding/metadata column. Report any write that could overwrite the signup record.
4. Confirm the email-platform sync is wrapped so a failure can't fail sign-in.
Report each step as OK or the exact problem with file and line. Don't change anything else.
```

## Частые вопросы

### Как получить точную модель iPhone в Swift?

Вызови `uname()` и прочитай поле `machine` структуры `utsname`. Оно вернёт идентификатор вроде `iPhone17,1`. `UIDevice.current.model` возвращает только «iPhone» или «iPad».

### Где хранить источник регистрации в базе?

У пользователя, с однократной записью. Для небольшого набора фактов хорошо подходит JSON-колонка с ключом `signup`, а настоящие колонки можно добавить позже для того, по чему часто фильтруешь. Последнее устройство храни в отдельной записи «последний вход».

### Нужно ли синхронизировать данные регистрации с email-платформой?

Да, если ты шлёшь разные письма в зависимости от источника. Скопируй на контакт несколько стабильных полей (приложение, способ входа, модель устройства, версия приложения) и отправь событие, которое может запустить воркфлоу.

### Считается ли запись модели устройства отслеживанием по правилам Apple?

Нет, само по себе нет. Под отслеживанием Apple понимает объединение твоих данных с данными других компаний ради рекламы или передачу их брокерам данных. Но эти данные всё равно нужно указать в ответах App Privacy.

### Что, если пользователь зарегистрировался на сайте, а потом пришёл в приложение?

Тогда запись `signup` создаст первый вход из приложения с `newAccount: false`, и по этому признаку видно, что аккаунт пришёл с сайта. Если тебе нужен first touch и там, записывай источник веб-регистрации отдельно.

### Нужно ли согласие на запись модели устройства и версии ОС?

Это first-party данные, отправленные вместе со входом и используемые для аналитики и поддержки, и это обычная практика, но укажи их в политике конфиденциальности и в ответах App Privacy. Если работаешь с регионами со строгими правилами согласия, проверь местные нормы.

## Что дальше

Когда эти пользователи уходят, [Как добавить удаление аккаунта по коду из письма](/blogs/ios-account-deletion-email-code) удаляет те же данные и останавливает их рассылки. Как отслеживать события продукта без платной платформы, читай в [бесплатной observability событий в Next.js](/blogs/free-event-observability-nextjs). Описанные здесь записи регистраций приходят из iPhone-приложений [Subclip](subclip:inline-signup-source).

Чтобы увидеть, откуда идёт твой веб-трафик и цитирования в ИИ-поиске, [Rankizz](rankizz:inline-guide-tracking) отслеживает ключевые слова и цитирования в ИИ-поиске.
