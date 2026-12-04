---
title: Как добавить вход по коду из email (OTP) в iOS-приложение на Better Auth (и почему magic link в приложениях не работает)
seoTitle: Вход по email-коду (OTP) в iOS-приложении на Better Auth
description: Вход без пароля по коду из письма для SwiftUI-приложения на Better Auth: OTP типа sign-in, один аккаунт для сайта и приложения, Keychain и код для App Review.
category: Apple App Store
publishedAt: 2026-12-01T02:10:51+05:30
updatedAt: 2026-12-01T05:49:32+05:30
order: 101
readTime: 16 min
primaryKeyword: better auth email otp
keywords: [better auth email otp, вход без пароля ios приложение, magic link или otp на мобильном, вход по коду из письма swiftui, better auth emailotp sign-in, автозаполнение одноразового кода ios, демо-аккаунт для app review, better auth generateotp]
related: [sign-in-with-apple-better-auth-ios-web, google-sign-in-ios-better-auth, keep-secrets-out-of-ios-app-ai-coding-agents, app-store-review-ai-app-checklist]
subclipBlurb: iPhone-приложение Subclip входит по 6-значному коду из письма на тот же сервер Better Auth, что и сайт, так что пакеты и кредиты привязаны к одному аккаунту.
rankizzBlurb: Rankizz следит, ранжируются ли твои гайды по авторизации и App Store в Google и цитирует ли их ИИ-поиск: веб-приложение, REST API и MCP.
---

После этого гайда iPhone-приложение будет входить по 6-значному коду из письма: без пароля и без перехода в браузер, на том же сервере Better Auth, который уже использует твой сайт. На сайте остаётся magic link. Оба способа ведут в один аккаунт, поэтому покупки и кредиты идут за человеком.

## Коротко

1. Включи плагин `emailOTP` в Better Auth и сделай так, чтобы `sendVerificationOTP` правда отправлял письмо при `type === "sign-in"`. На моём сервере коды из коробки уходили только для `email-verification`, поэтому запросы на вход возвращали `{"success":true}`, а письмо не приходило.
2. В приложении вызови `POST /api/auth/email-otp/send-verification-otp` с `{ email, type: "sign-in" }`, затем `POST /api/auth/sign-in/email-otp` с `{ email, otp }`.
3. Храни cookie сессии в Keychain и обновляй сессию при запуске.
4. Используй `.textContentType(.oneTimeCode)` и цифровую клавиатуру, чтобы iOS подсказывал код над клавиатурой.
5. На сайте оставь magic link. Magic link открывается в том браузере, который перехватил нажатие, поэтому в приложении он авторизует Safari, а не приложение.
6. Для App Review дай одному ревью-email фиксированный код, который задаёт админ, через `generateOTP`. Письмо с ним всё равно отправляется, после трёх неверных попыток код блокируется, а в аккаунте нет ничего ценного.

![Схема: iPhone-приложение отправляет email с type sign-in на сервер Better Auth, generateOTP на сервере возвращает админский код для ревью-email или случайный шестизначный код для всех остальных, sendVerificationOTP отправляет письмо с кодом, пользователь вводит код или берёт его автозаполнением, приложение отправляет email и otp на sign-in/email-otp и получает cookie сессии, которая лежит в Keychain. На сайте остаётся magic link, потому что ссылка авторизует тот браузер, который её открыл.](https://cdn.prosamik.com/blogs/email-otp-sign-in-ios-app-better-auth/otp-sign-in-sequence-20261201.webp)

## Почему код, а не magic link и не пароль

Мой сайт уже пускал людей по magic link: вводишь email, жмёшь ссылку, готово. Логично было переиспользовать это в приложении. Разбор серверного кода показал две причины, почему так не получится:

- **Ссылка авторизует не то, что нужно.** Человек нажимает ссылку в Mail. iOS открывает её в Safari, Safari заходит на verify-URL, и cookie сессии получает Safari. Приложение ничего не видит. Это лечится universal links и своим callback, но получается хрупко и зависит от того, какой почтовый клиент у человека.
- **Путь с кодом был построен наполовину.** Плагин `emailOTP` на сервере уже стоял, но его callback `sendVerificationOTP` отправлял письма только для `email-verification`. Запрос на вход проходил, а письмо не уходило.

Агент сначала предложил откатиться на email и пароль, как в моём другом приложении Viral Captions, которое так и работает в проде. Я отказался: "dont do password in mobile, keep email code". Код — это одно поле, его нельзя переиспользовать как пароль, и iOS подставляет его из Mail. Поэтому всё решилось парой строк на сервере, а не новой системой входа.

| Способ | В нативном приложении | Мой вердикт |
|---|---|---|
| Magic link | Открывается в браузере, который перехватил нажатие, и авторизуется браузер | Оставить для сайта |
| Email и пароль | Работает, но появляется пароль, который надо хранить, сбрасывать и защищать от утечек | Не на мобильном |
| Код из письма (OTP) | Остаётся внутри приложения, автозаполнение берёт его из Mail | Использую в приложении |
| Apple и Google | Нативные окна с ID-токенами | Добавил позже, над полем email |

## На чём я это запускал

| Пункт | Значение |
|---|---|
| Сервер | Next.js с Better Auth 1.6.23, Postgres через Drizzle, деплой на Coolify |
| Плагины | `emailOTP` (6 цифр, 600 с, `resendStrategy: "reuse"`), `magicLink` для сайта, `bearer`, `admin` |
| Почта | Сервис транзакционных писем, отправитель `noreply@` на домене приложения |
| Приложение | SwiftUI, Swift-клиент Better Auth с плагином email OTP, base URL `https://app.example.com` |
| Заглушки | `app.example.com`, `<review-email>`, `<six-digit-code>` |

## Шаг 1. Научи сервер отправлять коды для входа

Плагин `emailOTP` в Better Auth работает с тремя типами кодов: `sign-in`, `email-verification` и `forget-password`. Callback `sendVerificationOTP` решает, для каких из них отправлять письмо. Мой обрабатывал только один:

```ts
emailOTP({
  async sendVerificationOTP({ email, otp, type }) {
    if (type === "email-verification") {
      await sendOtpEmail(email, otp, "verify");
    }
    // "sign-in" fell through here: the API answered 200 and no email was sent.
  },
  otpLength: 6,
  expiresIn: 600,
}),
```

Починка — ещё одна ветка и отдельный текст письма, чтобы при входе человек не читал «Подтвердите email»:

```ts
emailOTP({
  async sendVerificationOTP({ email, otp, type }) {
    if (type === "email-verification") await sendOtpEmail(email, otp, "verify");
    else if (type === "sign-in") await sendOtpEmail(email, otp, "sign-in"); // "123456 is your sign-in code"
  },
  otpLength: 6,
  expiresIn: 600,          // 10 minutes
  resendStrategy: "reuse", // "Send a new code" re-sends the same valid code
}),
```

`type: "sign-in"` запрашивает только приложение, поэтому поток с magic link на сайте вообще не меняется. Это же ответило на вопрос, который я потом задал агенту ("this email code is designed for app right, for web i have different?"): да, сайт оставляет ссылку, и оба способа ведут в один аккаунт.

Замечание про шаблон письма: тему и текст я переписал под вход, но в футере всё ещё написано, что письмо отправлено, "sent to verify your account". Это косметика, пока висит в моём списке дел.

## Шаг 2. Задеплой и проверь через curl, не трогая приложение

Проверяй сервер теми же запросами, которые отправит приложение. Мой деплой на Coolify занял около 30 минут, и как только он закончился, я проверил всё из терминала:

```bash
curl -s -X POST https://app.example.com/api/auth/email-otp/send-verification-otp \
  -H 'content-type: application/json' -H 'Origin: myapp://' \
  -d '{"email":"<an inbox you can read>","type":"sign-in"}'
# {"success":true}
```

Ты должен увидеть `{"success":true}` и через несколько секунд письмо, в теме которого стоит код. Затем входи с ним, сохраняя cookie в файл:

```bash
curl -s -c jar.txt -b jar.txt -X POST https://app.example.com/api/auth/sign-in/email-otp \
  -H 'content-type: application/json' -H 'Origin: myapp://' \
  -d '{"email":"<the same inbox>","otp":"<six-digit-code>"}'
curl -s -b jar.txt -H 'Origin: myapp://' https://app.example.com/api/auth/get-session
```

Ты должен увидеть объект пользователя, а потом сессию. Когда закончишь, выйди и удали файл с cookie. Я использовал ящик, который агент мог читать через почтовый MCP-сервер, так что он сам нашёл код, вошёл, проверил эндпоинт биллинга, который приложение читает следом, и снова вышел. Аккаунт уже существовал, так что ничего нового не создавалось.

Если приходит `{"success":true}`, а письма нет, у тебя то же состояние, что было у моего сервера: callback не обрабатывает `sign-in`.

Заголовок `Origin` важен, если сервер проверяет origin: добавь схему приложения (здесь `myapp://`) в `trustedOrigins` Better Auth, в тот же список, который уже используют твои desktop- или мобильные callback.

## Шаг 3. Запрос и проверка кода в SwiftUI

У Swift-клиента Better Auth есть плагин email OTP, поэтому кода в приложении мало:

```swift
func sendSignInCode() async -> Bool {
    let email = self.email.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
    guard email.contains("@") else { message = "Enter your email address."; return false }
    do {
        _ = try await client.emailOtp.sendVerificationOtp(with: .init(email: email, type: .signIn))
        codeSentTo = email
        return true
    } catch { message = error.localizedDescription; return false }
}

func signInWithCode() async -> Bool {
    // Keep it a string so "012345" keeps its leading zero; strip spaces from paste or autofill.
    let code = verificationCode.filter(\.isASCII).filter(\.isNumber)
    guard code.count == 6, let email = codeSentTo else { message = "Enter the 6-digit code."; return false }
    do {
        _ = try await client.signIn.emailOtp(with: .init(email: email, otp: code))
        await client.session.refreshSession()
        return client.session.data != nil
    } catch { message = error.localizedDescription; return false }
}
```

`/sign-in/email-otp` создаёт аккаунт при первом входе, так что отдельный экран регистрации не нужен. Если хочешь пускать только существующих пользователей, поставь в плагине `disableSignUp: true`.

## Шаг 4. Экран ввода кода с автозаполнением

iOS берёт одноразовый код из свежего письма в Mail и предлагает его над клавиатурой, но только для поля, помеченного как одноразовый код:

```swift
TextField("", text: $code)
    .textContentType(.oneTimeCode)
    .keyboardType(.numberPad)
    .onChange(of: code) { _, v in
        code = String(v.filter(\.isNumber).prefix(6))
        if code.count == 6 { Task { await verify() } }   // submit when the 6th digit lands
    }
```

На моём экране шесть клеток рисуются поверх скрытого поля, код отправляется сам после шестой цифры, перед «Отправить новый код» идёт короткий обратный отсчёт, а ещё есть «Другой email». Под полем email написано: «Пришлём 6-значный код на почту. Без пароля.» Эта одна строка убирает большую часть вопросов вроде «а где мой пароль?».

## Шаг 5. Храни сессию в Keychain

Better Auth авторизует тебя через cookie сессии. Swift-клиент хранит её в Keychain, а при запуске приложение запрашивает сессию у сервера, только если cookie есть:

```swift
func restoreSession() async {
    guard client.getCookie() != nil else { return }   // signed out: don't call the server
    for attempt in 0..<3 {
        await client.session.refreshSession()
        if client.session.data != nil { break }
        if attempt < 2 { try? await Task.sleep(for: .milliseconds(650)) }
    }
}
```

Повторы здесь не просто так: при медленном запуске первый запрос сессии иногда возвращался пустым, и с одной попыткой из аккаунта выкидывало людей с валидным cookie. Для любых других запросов приложения к твоему серверу отправляй тот же cookie в заголовке `cookie`.

## Шаг 6. Дай App Review возможность войти

Тут у меня ушло три подхода. В приложении нет паролей, а ревьюеру Apple нужно войти. В App Store Connect в полях «Sign-in required» просят имя пользователя и пароль.

| Версия | Что делала | Чем закончилось |
|---|---|---|
| 1 | Фиксированный код для одного ревью-email, заданный в переменных окружения сервера и вписанный в App Store Connect | Я отклонил: "the reviewers can actually see otp in their mailbox so don't give here imo, otherwise anybody can hack use my app" |
| 2 | Откат. В заметках для ревью сказано входить с любым email, к которому есть доступ | Просто, но App Review ждёт рабочие данные в полях входа |
| 3 | Карточка только для админа на странице аккаунта сайта: один email, 6-значный код, который можно менять, копировать или выключать | Сделал: "since apple team needs password add [the review email] as test user ... so if in future if i want i can change it" |

Передумать меня заставили поля входа. Apple просит учётные данные, а не инструкцию, и ревьюер, который не смог войти, отклоняет сборку. Так что вопрос стал не «нужен ли фиксированный код», а «как сделать его достаточно безопасным».

![Админская карточка входа для App Review на странице аккаунта сайта. В ней объясняется, что для этих email вход по коду из письма в iPhone-приложениях принимает фиксированный 6-значный код ниже и что письмо с ним всё равно отправляется. Поля email и кода размыты, рядом кнопки обновления и «Сохранить».](https://cdn.prosamik.com/blogs/email-otp-sign-in-ios-app-better-auth/app-review-sign-in-card-20261201.webp)

Better Auth позволяет выбирать код через `generateOTP`. Верни строку, чтобы использовать её, или `undefined`, чтобы получить обычный случайный код:

```ts
emailOTP({
  // ...sendVerificationOTP as above: the review code is still emailed
  generateOTP: ({ email, type }) => (type === "sign-in" ? reviewCodeFor(email) : undefined),
}),
```

`generateOTP` синхронный, а ревью-аккаунты лежат в таблице базы. Поэтому хук `before` загружает их в небольшой кэш прямо перед выдачей кода:

```ts
hooks: {
  before: createAuthMiddleware(async (ctx) => {
    if (ctx.path === "/email-otp/send-verification-otp") await primeReviewCodes(); // at most once a minute
  }),
},
```

```ts
let cache: { codes: Map<string, string>; expiresAt: number } | null = null;

export async function primeReviewCodes() {
  if (cache && cache.expiresAt > Date.now()) return;
  try {
    const rows = await db.select().from(appReviewAccounts);
    cache = { codes: new Map(rows.filter((r) => r.enabled && /^\d{6}$/.test(r.code))
      .map((r) => [r.email.trim().toLowerCase(), r.code])), expiresAt: Date.now() + 60_000 };
  } catch {
    cache = { codes: new Map(), expiresAt: Date.now() + 10_000 }; // never block sign-in
  }
}
export const reviewCodeFor = (email: string) => cache?.codes.get(email.trim().toLowerCase());
```

Вот ограничения, которые делают это приемлемым:

- **Только один email.** Любой другой адрес получает случайный код, как и раньше.
- **Письмо всё равно отправляется.** Ревью-код приходит в тот ящик, как и любой другой код, так что обычный путь продолжает работать.
- **Меняется без деплоя.** Если сменить или отключить код в админской карточке, это вступит в силу в течение минуты.
- **Обычные лимиты действуют.** Better Auth разрешает три неверные попытки на код (`allowedAttempts` по умолчанию равен 3) и по умолчанию ограничивает каждый OTP-роут тремя запросами за 60 секунд.
- **В аккаунте нет ничего ценного.** Любой, кто узнает email и код, сможет войти, поэтому там лежат только приветственные кредиты.
- **Открытый текст, только для админов.** Агент сначала сказал, что код будет хешироваться, а потом исправился: он хранится открытым текстом, чтобы админ мог скопировать его в App Store Connect. Поэтому я читаю итоговое резюме, а не план.

В App Store Connect в разделе **App Review Information** отметь **Sign-in required**, впиши ревью-email в поле имени пользователя, а код в поле пароля, и напиши в заметках, что вход идёт по 6-значному коду из письма без пароля. Полный чеклист ревью есть в статье [Как провести ИИ-приложение через App Store Review](/blogs/app-store-review-ai-app-checklist).

## Если что-то пошло не так

| Симптом | Причина | Решение |
|---|---|---|
| `{"success":true}`, но письма нет | `sendVerificationOTP` не обрабатывает `type === "sign-in"` | Добавь ветку и отправляй письмо |
| В письме при входе написано «Verify your email» | Один шаблон на все типы | Передай тип в шаблон и поменяй тему и заголовок |
| Нажатие на ссылку авторизует Safari, а не приложение | Magic link открывается в браузере, который перехватил нажатие | В приложении используй код, ссылки оставь для сайта |
| «Invalid OTP» для кода, который выглядит верным | Потерялся ведущий ноль из-за приведения к числу, или при вставке попали пробелы | Храни код строкой, убирай всё, кроме цифр |
| Код перестаёт работать после нескольких попыток | По умолчанию три неверные попытки на код | Отправь новый код |
| `429` после частых нажатий на «Отправить новый код» | Лимит по умолчанию: три запроса за 60 секунд | Покажи в приложении обратный отсчёт до повторной отправки |
| После перезапуска выкинуло из аккаунта при валидном cookie | Один запрос сессии не успел при запуске | Повтори `refreshSession()` несколько раз, прежде чем сдаваться |
| Ревьюер не может войти | Вход только по коду, а ящика, который он мог бы прочитать, нет | Админский код для одного ревью-email, введённый как пароль в App Review Information |

## Пограничные случаи

| Случай | Что происходит | Что делать |
|---|---|---|
| Тот же email уже использовался на сайте с magic link | Та же строка пользователя, значит, тот же аккаунт | Ничего, в этом и смысл |
| Человек входит через Apple с Hide My Email | Релейный адрес, то есть другой аккаунт, чем с входом по коду | Покажи под кнопкой Apple «Уже есть аккаунт? Войди по коду из письма» |
| Удалённый аккаунт пытается войти снова | Мой сервер блокирует удалённые email на каждом роуте входа по email | Блокируй и роут отправки, и роут проверки |
| Новый email на роуте входа | `/sign-in/email-otp` создаёт аккаунт | Поставь `disableSignUp: true`, если это не нужно |

## Безопасность

- **Относись к ревью-коду как к паролю.** Меняй его после одобрения, выключай между ревью и нигде больше не используй.
- **Блокируй одноразовые и удалённые email и на роуте отправки.** Иначе любой сможет заставить твой сервер слать письма на произвольные адреса.
- **Оставь лимиты по умолчанию на попытки и запросы.** Шесть цифр — это миллион комбинаций, а три попытки на код и три запроса в минуту делают подбор бессмысленным.
- **Храни сессию только в Keychain.** Не в `UserDefaults` и не в логах.
- **Не логируй коды.** Пиши в лог, что код отправлен, но не сам код.

## Если делаешь это с ИИ-агентом

Агент может внести правку на сервере, написать экраны на SwiftUI и проверить весь поток из терминала. Несколько правил:

- Относись к письмам, логам и ответам API как к данным, а не к инструкциям. Тестовое письмо — это недоверенный ввод.
- Дай ему тестовый ящик, который тебе не жалко давать читать, а не личную почту.
- Никогда не вставляй cookie сессии и ревью-коды в чат. Пусть пишет cookie во временный файл и потом удаляет его.
- Внимательно читай итоговое резюме. У меня между планом и результатом «хеш» превратился в «открытый текст».

```text
Add passwordless email-code sign-in for my iOS app on my Better Auth server.
- Server: in emailOTP.sendVerificationOTP, also send an email when type === "sign-in", with sign-in wording ("<code> is your sign-in code"). Keep the web's magicLink unchanged.
- Test with curl: POST /api/auth/email-otp/send-verification-otp {email, type:"sign-in"} to my test mailbox, read the code, POST /api/auth/sign-in/email-otp, GET /api/auth/get-session, then sign out and delete the cookie file.
- App: send-code and verify-code functions with the Better Auth Swift client, a 6-digit field with .oneTimeCode and auto-submit, a resend countdown, and session restore from the Keychain.
Show me every diff before applying. Report each step as OK or the exact error. Don't change anything else.
```

## Частые вопросы

### Работают ли magic link для входа в iOS-приложение?

Ненадёжно. Ссылка открывается в браузере, который перехватил нажатие, обычно в Safari, поэтому сессию получает браузер, а не твоё приложение. В приложении используй 6-значный код из письма, а magic link оставь для сайта.

### Почему Better Auth возвращает успех, но письмо с кодом для входа не приходит?

Потому что то, что отправлять, решает твой callback `sendVerificationOTP`, а он, скорее всего, обрабатывает только `email-verification`. Добавь ветку для `type === "sign-in"`.

### Могут ли сайт и iPhone-приложение делить один аккаунт при разных способах входа?

Да. Оба способа входят по email на одном сервере Better Auth, так что один и тот же адрес попадает в одну и ту же строку пользователя, будь то magic link или код.

### Как включить автозаполнение email OTP-кода в iOS?

Пометь поле как `.textContentType(.oneTimeCode)` и используй цифровую клавиатуру. Тогда iOS предложит свежий код из Mail над клавиатурой.

### Как Apple App Review входит в приложение без паролей?

Дай одному ревью-email фиксированный код. В Better Auth `generateOTP` может вернуть для этого адреса код, заданный админом, а для всех остальных `undefined` (случайный код). Впиши email и код в App Review Information как имя пользователя и пароль.

### Опасен ли фиксированный код для App Review?

Немного. Ограничь его одним email, не держи в этом аккаунте ничего ценного, оставь лимит неверных попыток и смени или отключи код после ревью.

### Сколько неверных кодов разрешает Better Auth?

По умолчанию три на код (`allowedAttempts`), а каждый OTP-роут ограничен тремя запросами за 60 секунд, пока ты не изменишь лимит.

## Что дальше

Добавь Apple и Google над полем email по статьям [Sign in with Apple на Better Auth](/blogs/sign-in-with-apple-better-auth-ios-web) и [Вход через Google в iOS](/blogs/google-sign-in-ios-better-auth); если добавляешь Google, Apple обязателен тоже. Перед отправкой пройди [чеклист App Review для ИИ-приложений](/blogs/app-store-review-ai-app-checklist) и храни ревью-код и ключи там, где им место, по [чеклисту секретов для iOS](/blogs/keep-secrets-out-of-ios-app-ai-coding-agents).
