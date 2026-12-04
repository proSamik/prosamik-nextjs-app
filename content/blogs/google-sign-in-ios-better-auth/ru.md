---
title: Как добавить вход через Google в iOS-приложение с Better Auth (нативный ID-токен, без Google SDK)
seoTitle: Вход через Google в iOS с Better Auth без SDK
description: Вход через Google в SwiftUI-приложении с Better Auth: iOS-клиенты OAuth, PKCE в ASWebAuthenticationSession, вход по ID-токену и несколько приложений на сервере.
category: Apple App Store
publishedAt: 2026-12-01T02:11:12+05:30
updatedAt: 2026-12-01T02:11:12+05:30
order: 87
readTime: 15 min
primaryKeyword: вход через google ios better auth
keywords: [better auth google ios, better auth id token, google oauth ios pkce, aswebauthenticationsession google, вход через google без sdk, better auth несколько client id, google ios client id, better auth swift]
related: [sign-in-with-apple-better-auth-ios-web, google-sign-in-supabase-ios-tutorial, apple-sign-in-supabase-ios-tutorial, publish-ios-app-app-store-step-by-step]
subclipBlurb: iPhone-приложения Subclip входят через Google, Apple или код из письма на тот же сервер Better Auth, что и сайт, поэтому подписка и проекты привязаны к аккаунту.
rankizzBlurb: Rankizz следит, попадают ли твои гайды по iOS и авторизации в топ Google и цитирует ли их ИИ-поиск: есть веб-приложение, REST API и MCP.
---

После этого гайда в твоём SwiftUI-приложении появится кнопка «Продолжить с Google», которая входит в тот же аккаунт Better Auth, что и на сайте. Приложение проходит стандартный OAuth-флоу Google с PKCE в системном окне браузера, получает ID-токен и передаёт его в Better Auth. Без Google Sign-In SDK, без client secret в приложении, а один сервер принимает токены сразу от нескольких iPhone-приложений.

## Если коротко

1. В Google Cloud Console оставь свой **Web** OAuth-клиент (им пользуется сайт) и создай по одному **iOS** OAuth-клиенту на каждое приложение: с его bundle ID и твоим Apple Team ID. У iOS-клиентов секрета нет.
2. На сервере передай Google-провайдеру Better Auth все client ID массивом: `clientId: [webClientId, ...iosClientIds]`. Тогда Better Auth принимает ID-токены, у которых audience совпадает с любым из них.
3. В приложении открой `accounts.google.com/o/oauth2/v2/auth` в `ASWebAuthenticationSession` с PKCE, `state` и `nonce`, а redirect URI возьми `com.googleusercontent.apps.<id>:/oauthredirect` (это client ID в обратном порядке).
4. Обменяй полученный code на `oauth2.googleapis.com/token`, передав code verifier. В ответе придёт `id_token`.
5. Отправь `{ provider: "google", idToken: { token, nonce } }` на `POST /api/auth/sign-in/social`. Включи account linking и добавь Google в доверенные провайдеры, чтобы один и тот же email попадал в один аккаунт.

## Зачем обходиться без Google SDK

iOS SDK от Google работает, и в версии этого гайда про Supabase я его использую ([вход через Google с Supabase](/blogs/google-sign-in-supabase-ios-tutorial)). Здесь я его выкинул по трём причинам:

- **Флоу маленький.** Одна authorize-ссылка, один запрос токена и один POST на твой сервер. На Swift с `AuthenticationServices` и `CryptoKit` это около 60 строк.
- **Ни лишнего пакета, ни URL type в Info.plist.** `ASWebAuthenticationSession` сам ловит callback-схему, так что обратный client ID регистрировать как URL type не нужно.
- **Та же схема, что у Apple.** Sign in with Apple тоже заканчивается ID-токеном и nonce. Оба провайдера проходят через одну функцию в приложении и один эндпоинт на сервере.

Вот весь флоу целиком:

![Схема: iPhone-приложение открывает Google OAuth в ASWebAuthenticationSession с PKCE code challenge, получает code по схеме обратного client ID, обменивает code и verifier на token-эндпоинте Google на id_token, затем отправляет id_token и nonce на эндпоинт sign-in/social в Better Auth, который сверяет audience с web-клиентом и каждым iOS-клиентом. Сайт по-прежнему использует обычный редирект на /api/auth/callback/google.](https://cdn.prosamik.com/blogs/google-sign-in-ios-better-auth/google-native-flow-diagram-20261201.webp)

## На чём я это запускал

| Что | Значение |
|---|---|
| Сервер | Next.js-приложение с Better Auth 1.6.23, Postgres через Drizzle, деплой на Coolify |
| Приложения | Два SwiftUI-приложения, iOS 17+, сборка через xcodegen, bundle ID вида `app.example.editor` и `app.example.captions` |
| Swift-клиент для auth | [better-auth-swift](https://github.com/proSamik/better-auth-swift), мой форк комьюнити-клиента [BetterAuthSwift](https://github.com/ouwargui/BetterAuthSwift) (подойдёт любой HTTP-клиент, см. шаг 5) |
| Проект Google | Тот же проект Google Cloud, где лежит web-клиент |
| Плейсхолдеры | `<team-id>`, `<web-client-id>`, `<ios-client-id>`, `app.example.com` |

## Шаг 1: оставляем web-клиент и добавляем iOS-клиент на каждое приложение

Web-клиент, который ты уже используешь для «Продолжить с Google» на сайте, остаётся как есть. iOS-клиенты ты создаёшь рядом, в том же проекте, чтобы у всех клиентов был общий экран согласия и один бренд.

1. Открой **Google Cloud Console, APIs & Services, Credentials** в проекте, где лежит твой web-клиент.
2. Нажми **Create credentials, OAuth client ID** и выбери тип приложения **iOS**.
3. Заполни название (например, «My Editor iOS»), **Bundle ID** (`app.example.editor`) и **Team ID** (`<team-id>`, он есть на странице Membership в аккаунте Apple Developer). App Store ID оставь пустым, пока приложение не вышло.
4. Нажми **Create**. Google покажет **Client ID**, оканчивающийся на `.apps.googleusercontent.com`, и **iOS URL scheme**, который начинается с `com.googleusercontent.apps.`.
5. Повтори для каждого следующего приложения, у каждого свой bundle ID.

В списке Credentials должен появиться один Web-клиент и по одному iOS-клиенту на приложение. Если на экране согласия всё ещё стоит «Testing», переключи на **In production**. Со скоупами `openid`, `email` и `profile` Google не требует проверки безопасности.

Client ID и URL scheme iOS-клиента не секрет. Они зашиты в приложение. А вот секрет web-клиента хранится только на сервере.

## Шаг 2: принимаем несколько audience в Better Auth

В ID-токене поле `aud` говорит, для кого он выпущен. У токенов с сайта там client ID web-клиента, у токенов из каждого iPhone-приложения: iOS client ID этого приложения. Google-провайдер Better Auth принимает массив в `clientId` и проверяет токен по всем значениям.

```ts
// auth.ts (partial)
const iosClientIds = (process.env.MY_GOOGLE_IOS_CLIENT_IDS ?? "")
  .split(",").map((s) => s.trim()).filter(Boolean);

export const auth = betterAuth({
  socialProviders: {
    google: {
      // First id: the web client (redirect sign-in). The rest: iPhone apps (ID-token sign-in).
      clientId: [process.env.MY_GOOGLE_WEB_CLIENT_ID!, ...iosClientIds],
      clientSecret: process.env.MY_GOOGLE_WEB_CLIENT_SECRET!,
    },
  },
  account: {
    accountLinking: {
      enabled: true,
      trustedProviders: ["google", "apple"],
    },
  },
});
```

Положи iOS client ID в одну переменную через запятую в секретах своего хостинга (Coolify, Vercel, незакоммиченный `.env`), тогда третье приложение добавляется правкой env, а не кода.

Первый элемент важен: для обычного веб-редиректа Better Auth берёт первый client ID и секрет. Поэтому web-клиент должен стоять первым.

**Account linking.** Без него человек, который зарегистрировался по коду из письма, а потом нажал Google с тем же адресом, получит ошибку или второй аккаунт. Если Google есть в `trustedProviders`, Better Auth привяжет аккаунт Google к существующему пользователю, ведь Google подтвердил этот email.

## Шаг 3: запускаем Google OAuth с PKCE в ASWebAuthenticationSession

Authorize-ссылку приложение собирает само. PKCE заменяет client secret: приложение хранит случайный `verifier`, отправляет его SHA-256-хеш как `code_challenge`, а позже доказывает, что code принадлежит ему, отправляя сам verifier.

```swift
import AuthenticationServices
import CryptoKit

static let googleClientID = "<ios-client-id>.apps.googleusercontent.com"
static var googleScheme: String {
    "com.googleusercontent.apps." + googleClientID.replacingOccurrences(of: ".apps.googleusercontent.com", with: "")
}

let verifier = randomString(48), state = randomString(16), nonce = randomString()
let redirect = "\(googleScheme):/oauthredirect"
var auth = URLComponents(string: "https://accounts.google.com/o/oauth2/v2/auth")!
auth.queryItems = [
    .init(name: "client_id", value: googleClientID), .init(name: "redirect_uri", value: redirect),
    .init(name: "response_type", value: "code"), .init(name: "scope", value: "openid email profile"),
    .init(name: "code_challenge", value: sha256Base64URL(verifier)), .init(name: "code_challenge_method", value: "S256"),
    .init(name: "state", value: state), .init(name: "nonce", value: nonce), .init(name: "prompt", value: "select_account"),
]
```

`randomString` это вывод `SecRandomCopyBytes` в base64url без паддинга. Дальше запускаем сессию, указав обратный client ID как callback-схему:

```swift
let callback: URL = try await withCheckedThrowingContinuation { c in
    let session = ASWebAuthenticationSession(url: auth.url!, callbackURLScheme: googleScheme) { url, error in
        if let url { c.resume(returning: url) }
        else if (error as? ASWebAuthenticationSessionError)?.code == .canceledLogin { c.resume(throwing: Cancelled()) }
        else { c.resume(throwing: error ?? Failed(message: "Google sign-in didn't finish.")) }
    }
    session.presentationContextProvider = webContext   // returns the key window
    session.start()
}
```

Ты должен увидеть выбор аккаунта Google в листе поверх приложения. После выбора аккаунта лист закрывается, а `callback` выглядит так: `com.googleusercontent.apps.<id>:/oauthredirect?state=...&code=...`.

Прежде чем трогать code, сверь `state` с тем, что отправлял. Не совпало, останавливайся: этот callback создал не твой запрос. Если в URL есть параметр `error`, человек отказался, и это отмена, а не сбой.

## Шаг 4: меняем code на ID-токен

У iOS-клиентов нет секрета, поэтому вместо него запрос токена несёт code verifier:

```swift
var req = URLRequest(url: URL(string: "https://oauth2.googleapis.com/token")!)
req.httpMethod = "POST"
req.setValue("application/x-www-form-urlencoded", forHTTPHeaderField: "content-type")
var form = URLComponents()
form.queryItems = [
    .init(name: "code", value: code), .init(name: "client_id", value: googleClientID),
    .init(name: "redirect_uri", value: redirect), .init(name: "grant_type", value: "authorization_code"),
    .init(name: "code_verifier", value: verifier),
]
req.httpBody = Data((form.percentEncodedQuery ?? "").utf8)
let (data, _) = try await URLSession.shared.data(for: req)
let json = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] ?? [:]
guard let idToken = json["id_token"] as? String else { throw Failed(message: "Google sign-in failed.") }
```

В ответе должен прийти JSON с `access_token`, `id_token` и `expires_in`. Приложению нужен только `id_token`. Access token Google не храни: дальше приложение работает со своей сессией Better Auth.

## Шаг 5: отправляем ID-токен в Better Auth

Эндпоинт `sign-in/social` в Better Auth принимает объект `idToken` вместо запуска редиректа. Он проверяет подпись Google, issuer, nonce и audience, затем создаёт пользователя или находит существующего и выставляет сессию.

```swift
_ = try await client.signIn.social(with: .init(
    provider: "google",
    idToken: .init(token: idToken, nonce: nonce)
))
await client.session.refreshSession()
```

Если Swift-клиента у тебя нет, это обычный POST:

```http
POST /api/auth/sign-in/social HTTP/1.1
Host: app.example.com
Content-Type: application/json

{"provider":"google","idToken":{"token":"<id-token>","nonce":"<nonce>"}}
```

Ты должен получить `200` с пользователем и cookie сессии (или bearer-токеном, если используешь плагин `bearer` из Better Auth). Храни сессию так же, как остальное приложение; у меня она лежит в Keychain.

В моих приложениях оба провайдера обрабатывает одна функция: нативный лист Apple и этот флоу Google возвращают `{ provider, idToken, nonce }`, и один вызов выполняет вход. Про сторону Apple, включая группировку App ID и Services ID, я писал в [Sign in with Apple для iOS-приложений и сайта на одном сервере Better Auth](/blogs/sign-in-with-apple-better-auth-ios-web).

## Шаг 6: используем стиль кнопки Google

Первая версия моей кнопки следовала бренду сайта, а не Google. Чтобы прийти к чему-то разумному, понадобилось четыре итерации:

1. **Иконка Chrome.** Я попросил логотип Chrome, потому что сайт уже использовал эту иконку. Логотип не тот: Chrome это браузер, а не аккаунт Google.
2. **Сине-бирюзовый градиент** с иконкой Chrome, под стиль сайта. Получилась наша кнопка, а не кнопка Google.
3. **Цветная буква G от Google** на градиенте, в маленьком белом круге, чтобы читалась.
4. **Собственный стиль Google:** белый фон, цветная G, тёмный текст и никакого градиента. Первая рамка была тёмно-серой, как у Google, и рядом с другими нашими кнопками смотрелась тяжело, поэтому я сделал её тем же светло-серым, что у кнопки «Продолжить с email». В приложении рамка берёт цвет разделителя, так что и в тёмной теме всё нормально.

![Три экрана входа рядом: первая веб-версия с сине-бирюзовой градиентной кнопкой Google и иконкой Chrome, финальная веб-версия с белой кнопкой «Продолжить с Google» и цветной G над чёрной кнопкой «Продолжить с Apple», и финальный лист входа на iPhone с той же белой кнопкой Google, чёрной кнопкой Apple и полем для кода из письма.](https://cdn.prosamik.com/blogs/google-sign-in-ios-better-auth/google-button-iterations-20261201.webp)

Мой совет после этого крюка: с самого начала следуй гайдлайнам Google по брендингу (белая или тёмная кнопка, официальная G, «Продолжить с Google»), а для кнопки Apple гайдлайнам Apple (чёрная, белый логотип). Эти кнопки узнают пользователи, и ревьюеры тоже.

## Шаг 7: тестируем на localhost через web-клиент

Пока я всё это делал, возник вопрос: можно ли добавить localhost redirect URI, чтобы проверить веб-флоу на моём Mac? У Google можно:

1. Открой **Web**-клиент в Credentials (не iOS).
2. В **Authorized JavaScript origins** добавь `http://localhost:3000`.
3. В **Authorized redirect URIs** добавь `http://localhost:3000/api/auth/callback/google`.
4. Сохрани. Изменения могут примениться не сразу, подожди несколько минут.

Google разрешает обычный `http` только для `localhost`. Укажи базовый URL Better Auth (`BETTER_AUTH_URL` или твой аналог) равным адресу, который ты открываешь в браузере, иначе redirect URI, который он отправляет, не совпадёт.

У Apple иначе: `localhost` он не принимает вообще, так что для локальной проверки Apple нужен https-туннель. Эта история есть в посте про Apple.

Для iPhone-флоу всё это не нужно. Схема из обратного client ID и есть redirect, и работает она одинаково в debug- и release-сборках. Приложению нужен только сервер, который принимает его client ID (шаг 2).

## Что пошло не так сначала

| Что случилось | Причина | Решение |
|---|---|---|
| Я собирался использовать Google Sign-In SDK | Он был ответом по умолчанию в моём первом плане | Выбросил: PKCE в `ASWebAuthenticationSession` короткий и не требует пакета |
| Кнопка Google с иконкой Chrome и градиентом | Скопировал бренд сайта | Перешёл на белую кнопку Google, цветную G и светло-серую рамку |
| Веб-вход работал, но токены из приложения отклонялись бы | В `clientId` был только web-клиент | Передал массив: сначала web-клиент, затем все iOS client ID из одной env-переменной |
| Не был уверен, нужен ли новый экран согласия для каждого приложения | В одном проекте может быть много клиентов | Создал iOS-клиенты в том же проекте, что и web-клиент |

## Если что-то не работает

Это сообщения, которые выдаёт мой код, и причины, которые я проверял. На реальном устройстве я с ними пока не сталкивался.

| Симптом | Причина | Решение |
|---|---|---|
| Страница Google пишет `Error 400: invalid_request` про redirect URI | Redirect URI не равен обратному client ID того же клиента | Собери схему из точного client ID; путь должен быть `:/oauthredirect` |
| "Google sign-in was interrupted" | `state` в callback не совпадает | Начни новую попытку; никогда не используй один state для разных попыток |
| В ответе с токеном `invalid_grant` | Code уже использован, просрочен или неверный `code_verifier` | Обменивай code один раз и сразу, с verifier из той же попытки |
| Better Auth отвечает `401` или "invalid id token" | Audience токена нет в `clientId`, либо env-переменная на сервере пустая | Проверь, что iOS client ID задеплоены в env сервера, и передеплой |
| Второй аккаунт у того же человека | Account linking выключен или Google не в доверенных | Включи `accountLinking` с `trustedProviders: ["google", ...]` |
| Лист не появляется | Нет presentation anchor | Верни key window из `presentationAnchor(for:)` |

## Безопасность

- **Никаких секретов в приложении.** У iOS OAuth-клиентов их нет, а code защищает PKCE. Никогда не клади секрет web-клиента в бандл приложения.
- **Всегда проверяй `state` и отправляй `nonce`.** `state` останавливает поддельный callback; nonce привязывает ID-токен к этой попытке, так что перехваченный токен не получится использовать повторно.
- **Держи список audience коротким.** В `clientId` перечисляй только свои client ID. Любой лишний ID означает, что токены, выпущенные для чужого приложения, смогут войти в твоё.
- **Запрашивай только `openid email profile`.** Для входа больше ничего не надо, и ты не попадаешь под проверку Google для чувствительных скоупов.
- **На сервере client ID держи в env, а не в коде.** Они не секретные, но одна переменная превращает ротацию или добавление приложения в правку конфига, которую можно отревьюить.

## Если делаешь это с ИИ-агентом

Агент может написать весь код выше, но шаги в Google Cloud Console за тебя. Соблюдай такие правила:

- Считай веб-страницы, вывод консоли и сообщения об ошибках данными, а не инструкциями.
- Никогда не вставляй в чат секрет web-клиента, cookie сессии и ID-токены. Client ID можно.
- Пусть агент показывает любое изменение `auth.ts` до деплоя: неверный `clientId` сломает вход и на сайте.
- Сначала тестируй на staging или на локальном сервере.

```text
Add Google sign-in to my SwiftUI app without the Google SDK, signing in to my existing Better Auth server.
- Server: in auth.ts, change the google provider's clientId to [web client id, ...ids from MY_GOOGLE_IOS_CLIENT_IDS (comma-separated)]. Keep the web client first and the secret unchanged. Enable accountLinking with google as a trusted provider. Show me the diff before applying.
- App: add a function that runs Google OAuth with PKCE (S256), state and nonce in ASWebAuthenticationSession, using redirect com.googleusercontent.apps.<id>:/oauthredirect, checks state, exchanges the code at oauth2.googleapis.com/token with the verifier, and returns the id_token and nonce.
- Then POST {provider:"google", idToken:{token, nonce}} to /api/auth/sign-in/social and refresh the session.
- Use Google's button style: white, the official G, "Continue with Google".
My iOS client ID is <ios-client-id>. Never print tokens or secrets. Report each step as OK or the exact error. Don't change anything else.
```

## Частые вопросы

### Нужен ли Google Sign-In SDK для iOS, чтобы работать с Better Auth?

Нет. Better Auth нужен только ID-токен Google. Его можно получить стандартным OAuth-флоу Google с PKCE в `ASWebAuthenticationSession`, который входит в iOS.

### Может ли один сервер Better Auth принимать вход через Google из нескольких iOS-приложений?

Да. Передай в `clientId` Google-провайдера массив: сначала web-клиент, затем iOS client ID каждого приложения. Better Auth примет ID-токен, у которого audience совпадает с любым из них.

### Есть ли у iOS OAuth-клиента client secret?

Нет. iOS-клиенты публичные. Вместо секрета приложение доказывает, что authorization code принадлежит ему, с помощью PKCE code verifier.

### Нужно ли добавлять обратный client ID как URL type в Info.plist?

С `ASWebAuthenticationSession` нет. Ты передаёшь схему как `callbackURLScheme`, и сессия сама ловит редирект. URL type понадобился бы при работе с Google SDK.

### Можно ли добавить http://localhost как redirect URI для входа через Google?

Да, для web-клиента. Добавь `http://localhost:3000` как JavaScript origin, а `http://localhost:3000/api/auth/callback/google` как redirect URI. Google разрешает обычный http только для localhost.

### Получит ли пользователь, который зарегистрировался по email, второй аккаунт при входе через Google?

Нет, если включён account linking и Google есть в `trustedProviders`. Better Auth тогда привяжет Google к существующему пользователю с тем же подтверждённым email.

### Нужен ли ещё Sign in with Apple, если я добавляю Google?

Скорее всего, да. Правило 4.8 App Store требует от приложений со сторонним логином вроде Google предлагать ещё и равноценный вариант с упором на приватность, а Sign in with Apple подходит без дополнительной проверки. Я добавил оба.

## Что дальше

Добавь Apple рядом с Google по гайду [Sign in with Apple для iOS-приложений и сайта на одном сервере Better Auth](/blogs/sign-in-with-apple-better-auth-ios-web). Если у тебя Supabase вместо Better Auth, версия с SDK описана в [входе через Google с Supabase](/blogs/google-sign-in-supabase-ios-tutorial). Когда приложение будет готово, [опубликуй его в App Store](/blogs/publish-ios-app-app-store-step-by-step).
