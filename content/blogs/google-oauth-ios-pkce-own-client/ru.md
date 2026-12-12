---
title: Как дать пользователям подключить свой Google OAuth-клиент в iOS-приложении
seoTitle: Как сделать Google OAuth с PKCE на iOS со своим клиентом
description: Дай пользователям вставить свой Google OAuth client ID в iOS-приложение, храни его в Keychain и входи через PKCE и ASWebAuthenticationSession.
category: Инструменты разработчика
publishedAt: 2026-12-12T10:50:00+05:30
updatedAt: 2026-12-12T10:50:00+05:30
order: 168
readTime: 14 min
primaryKeyword: google oauth ios pkce
keywords: [google oauth ios без sdk, свой oauth клиент, aswebauthenticationsession google sign in, reversed client id url scheme, pkce s256 swift, youtube data api oauth ios, хранить oauth client id в keychain, google oauth testing 7 дней, oauth2redirect ios, open source приложение google oauth]
related: [google-sign-in-ios-better-auth, google-sign-in-supabase-ios-tutorial, ipad-live-streaming-studio-metal-compositor, stream-mac-screen-camera-ipad-youtube]
subclipBlurb: Subclip — ИИ-видеоредактор с приложением для macOS, в нём удобно записать и обрезать короткий разбор настройки OAuth вроде этой.
rankizzBlurb: Rankizz следит, ранжируются ли твои гайды про iOS и авторизацию в Google и цитирует ли их ИИ-поиск; есть веб-приложение, REST API и MCP-сервер.
---

Чтобы пользователи могли подключить свой Google OAuth-клиент к iOS-приложению, добавь в настройки поле, куда они вставляют client ID (и необязательный секрет), храни его в Keychain и собирай весь вход из этого значения во время работы: URL авторизации, redirect-схему из перевёрнутого client ID, которую слушает `ASWebAuthenticationSession`, и обмен токенов с PKCE. Ничего о клиенте не вкомпилировано в приложение, так что open-source приложение может выходить без общего проекта в Google, а токены каждого пользователя идут прямо в Google в рамках его собственной квоты.

Именно так [Panda Stream](https://github.com/proSamik/panda-stream), моё open-source приложение для стриминга с iPad (AGPL-3.0), входит в YouTube, чтобы создавать трансляции и читать чат. Код ниже — из его `GoogleOAuth.swift` и `YouTubeAccount.swift`, а шаги для пользователя — раздел README [YouTube sign-in with your own Google client](https://github.com/proSamik/panda-stream#youtube-sign-in-with-your-own-google-client). Google SDK здесь не участвует. На [странице проекта Panda Stream](/projects/panda-stream) собраны скриншоты, возможности и все загрузки.

```app-card
panda-stream
```

![Panda Stream на iPad Pro, готовый к эфиру: сверху Settings, Follow и Chat и красная кнопка Go Live; слева монитор экрана Mac на 56 fps и 8 мс, монитор камеры со сгенерированной ИИ заменой из OBS Virtual Camera на 58 fps и ползунки микрофона iPad и звука Mac; справа Stream Preview со сценой Screen + Cam и пузырём камеры; под ним кнопки сцен Screen, Screen + Cam, Camera, Side by Side и Be Right Back.](https://cdn.prosamik.com/blogs/google-oauth-ios-pkce-own-client/panda-stream-ipad-studio-clear-20261212.webp)

![Схема: свой Google OAuth-клиент, процесс входа на iPad. Пользователь вставляет client ID и необязательный секрет и нажимает Save Client; они сохраняются в Keychain на этом устройстве как google-client-id и google-client-secret. Sign in with Google создаёт verifier из 32 случайных байт, challenge как S256 от verifier и state из 16 случайных байт, затем открывает ASWebAuthenticationSession (ephemeral) на accounts.google.com/o/oauth2/v2/auth. Google делает редирект на com.googleusercontent.apps.<id>:/oauth2redirect с code и state. Приложение проверяет state и отправляет POST на oauth2.googleapis.com/token с code и code_verifier, плюс client_secret, если он задан. Refresh-токен и выданный scope идут в Keychain, access-токен остаётся только в памяти, а YouTube Data API используется, чтобы создать трансляцию, проверить ключ и читать чат.](https://cdn.prosamik.com/blogs/google-oauth-ios-pkce-own-client/oauth-flow-20261212.webp)

## Если коротко

1. **Проверяй и храни клиента.** Принимай только ID, которые заканчиваются на `.apps.googleusercontent.com`; сохраняй ID (и секрет, если он есть) в Keychain с классом доступности «только это устройство».
2. **Выводи redirect из ID.** Переверни его: `123-abc.apps.googleusercontent.com` превращается в схему `com.googleusercontent.apps.123-abc` и redirect URI `com.googleusercontent.apps.123-abc:/oauth2redirect`.
3. **Используй PKCE.** Сгенерируй случайный verifier (32 байта, base64url, то есть 43 символа), отправь `code_challenge = base64url(SHA-256(verifier))` с `code_challenge_method=S256` и случайный `state`.
4. **Открой Google в `ASWebAuthenticationSession`** с перевёрнутой схемой в качестве callback-схемы. Раз ты передаёшь схему в сессию, регистрировать её в `Info.plist` не нужно.
5. **Проверь `state`, затем обменяй код** на `https://oauth2.googleapis.com/token` с `code_verifier`, добавляя `client_secret`, только если пользователь его указал. Refresh-токен держи в Keychain, а access-токен в памяти.

## На чём это собрано и протестировано

| Что | Значение |
|---|---|
| Приложение | Panda Stream для iPad, iPadOS 17 или новее, SwiftUI |
| Устройство | iPad Pro 11 дюймов (M4) |
| Авторизация | Google OAuth 2.0 для установленных приложений, authorization code с PKCE (S256) |
| Окно браузера | SwiftUI `webAuthenticationSession` (`ASWebAuthenticationSession`), ephemeral |
| Scope | `https://www.googleapis.com/auth/youtube` |
| Хранение | Generic password в Keychain, `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly`, без синхронизации |
| Тесты | Юнит-тесты на проверку client ID, PKCE, state, необязательный секрет и сохранённого клиента |
| Заглушки | `123-abc.apps.googleusercontent.com` — выдуманный client ID |

## Зачем давать пользователям подключать свой клиент

Обычно вход через Google добавляют так: создают один OAuth-клиент в своём проекте Google Cloud и вкомпилируют его ID в приложение. Для закрытого приложения с бэкендом это правильно. Для Panda Stream это не подошло:

- **Сервера нет.** Приложение говорит с YouTube напрямую; у него нет бэкенда, который держал бы клиента или проксировал токены.
- **Оно open source и ставится в обход App Store.** Любой может собрать его под своим bundle ID, а OAuth-клиент для iOS привязан к одному bundle ID. Клиент, вкомпилированный для `com.prosamik.pandastream`, не работает в копии, подписанной как `com.yourname.pandastream`.
- **Чувствительным scope нужна верификация.** Для создания трансляций нужен scope YouTube. Общий клиент означает пройти верификацию Google за всех и делить одну квоту API между всеми пользователями.
- **Вход необязателен.** Для стрима хватает ключа трансляции YouTube. Вход добавляет удобства: Go Live создаёт трансляцию с названием и видимостью, проверяет, что ключ принадлежит аккаунту, показывает «LIVE», только когда YouTube получает видео, и читает чат.

Поэтому каждый пользователь, которому нужны эти удобства, создаёт бесплатный Google OAuth-клиент в своём аккаунте, оставляет его в «Testing», добавляет себя тестовым пользователем и вставляет client ID в приложение. Сборка всё ещё может нести ID по умолчанию для собственных копий разработчика (`STUDIODESK_GOOGLE_CLIENT_ID` в xcconfig, который игнорирует git), а клиент, сохранённый в настройках, его перекрывает.

## Шаг 1: создать Google OAuth-клиент (это делают пользователи)

Это шаги из README, которые приложение показывает и в окне справки:

1. В консоли Google Cloud создай проект (с любым названием).
2. В **APIs & Services → Library** («API и сервисы» → «Библиотека») включи **YouTube Data API v3**.
3. В **Google Auth Platform** (экран согласия OAuth) выбери **External** (внешний), заполни название приложения и свою почту и добавь свой аккаунт Google в **Test users** (тестовые пользователи).
4. В **Credentials** (учётные данные) создай **OAuth client ID** с типом **iOS** и bundle ID приложения, которое ты запускаешь (`com.prosamik.pandastream` для официальных сборок, свой префикс для своих).
5. Скопируй client ID; он заканчивается на `.apps.googleusercontent.com`.
6. В приложении: **Settings → YouTube account → Your Google OAuth client**, вставь его, нажми **Save Client**, затем **Sign in with Google**.

У iOS-клиентов нет client secret. В документации Google для установленных приложений это сказано прямо: «Client secret не применяется к запросам от клиентов, зарегистрированных как приложения Android, iOS или Chrome». Поле секрета есть для пользователей, которые создают другой тип клиента, у которого он есть.

## Шаг 2: проверить client ID и вывести redirect

Всё начинается с одного value-типа. Он отклоняет всё, что не является client ID Google, и строит redirect из самого ID:

```swift
nonisolated struct GoogleOAuth: Sendable {
    static let scope = "https://www.googleapis.com/auth/youtube"
    static let authorizeURL = URL(string: "https://accounts.google.com/o/oauth2/v2/auth")!
    static let tokenURL = URL(string: "https://oauth2.googleapis.com/token")!
    static let revokeURL = URL(string: "https://oauth2.googleapis.com/revoke")!
    private static let clientSuffix = ".apps.googleusercontent.com"

    let clientID: String
    /// Only some client types have one; iOS clients don't. Sent in the token requests when set.
    let clientSecret: String?

    init?(clientID: String?, clientSecret: String? = nil) {
        guard let id = clientID?.trimmingCharacters(in: .whitespacesAndNewlines), Self.isValidClientID(id) else { return nil }
        self.clientID = id
        let secret = clientSecret?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        self.clientSecret = secret.isEmpty ? nil : secret
    }

    static func isValidClientID(_ id: String) -> Bool {
        let name = id.dropLast(clientSuffix.count)
        return id.hasSuffix(clientSuffix) && !name.isEmpty
            && name.allSatisfy { $0.isASCII && ($0.isLetter || $0.isNumber || $0 == "-") }
    }

    /// Google's redirect scheme for iOS clients: the client ID reversed.
    var callbackScheme: String { "com.googleusercontent.apps." + clientID.dropLast(Self.clientSuffix.count) }
    var redirectURI: String { callbackScheme + ":/oauth2redirect" }
}
```

Гайд Google по настройке iOS велит добавить «кастомную URL-схему на основе перевёрнутого client ID», которая определена как «твой client ID с полями, разделёнными точками, в обратном порядке», например `com.googleusercontent.apps.1234567890-abcdefg`. Гайд для установленных приложений указывает redirect как `com.googleusercontent.apps.123:redirect_uri_path` с необязательным путём вроде `/oauth2redirect`. Проверка нужна не только для порядка: ID становится частью URL-схемы, так что в нём должны быть только буквы, цифры и дефисы.

Юнит-тест фиксирует это сопоставление:

```swift
@Test func googleClientIDMustBeAnIOSClient() {
    #expect(GoogleOAuth(clientID: nil) == nil)
    #expect(GoogleOAuth(clientID: "") == nil)
    #expect(GoogleOAuth(clientID: "$(STUDIODESK_GOOGLE_CLIENT_ID)") == nil)   // unexpanded build setting
    #expect(GoogleOAuth(clientID: ".apps.googleusercontent.com") == nil)
    let oauth = GoogleOAuth(clientID: " \(clientID) ")
    #expect(oauth?.callbackScheme == "com.googleusercontent.apps.123-abc")
    #expect(oauth?.redirectURI == "com.googleusercontent.apps.123-abc:/oauth2redirect")
}
```

Случай с `$(STUDIODESK_GOOGLE_CLIENT_ID)` — реальный: когда build setting пустой, `Info.plist` может содержать нераскрытую переменную, и приложение должно считать это «клиента нет».

## Шаг 3: хранить клиента в Keychain

`YouTubeAccount` владеет клиентом и входом. Сохранение другого клиента сначала выполняет выход, потому что refresh-токен работает только с тем клиентом, который его выдал:

```swift
func setClient(id: String, secret: String) throws {
    guard let new = GoogleOAuth(clientID: id, clientSecret: secret) else { throw ClientError.invalidID }
    if new.clientID != oauth?.clientID, isSignedIn { signOut() }
    try keychain.set(Data(new.clientID.utf8), for: Self.clientIDAccount)        // "google-client-id"
    if let secret = new.clientSecret {
        try keychain.set(Data(secret.utf8), for: Self.clientSecretAccount)      // "google-client-secret"
    } else {
        try keychain.remove(Self.clientSecretAccount)
    }
    loadClient()
}

private func loadClient() {
    let saved = stored(Self.clientIDAccount)
    hasOwnClient = GoogleOAuth(clientID: saved) != nil
    oauth = hasOwnClient ? GoogleOAuth(clientID: saved, clientSecret: stored(Self.clientSecretAccount))
                         : GoogleOAuth(clientID: defaultClientID)
}
```

Хранилище под этим — элемент Keychain типа generic password на каждое имя аккаунта, добавленный с `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly` и `kSecAttrSynchronizable: false`, так что он никогда не синхронизируется с iCloud и не переезжает на другое устройство в резервной копии. В том же хранилище лежат refresh-токен (`google-refresh-token`) и scope, которые выдал Google (`google-granted-scope`). Access-токен на диск никогда не попадает.

Является ли client ID секретом? Не совсем: он виден в каждом URL авторизации. Но он привязан к проекту и квоте пользователя в Google, а необязательный секрет — это секрет, так что оба идут в Keychain, а client ID никогда не пишется в логи.

## Шаг 4: PKCE и запрос авторизации

```swift
func authorizationRequest() -> Request {
    let verifier = Self.randomToken(bytes: 32), state = Self.randomToken(bytes: 16)
    var components = URLComponents(url: Self.authorizeURL, resolvingAgainstBaseURL: false)!
    components.queryItems = [
        URLQueryItem(name: "client_id", value: clientID),
        URLQueryItem(name: "redirect_uri", value: redirectURI),
        URLQueryItem(name: "response_type", value: "code"),
        URLQueryItem(name: "scope", value: Self.scope),
        URLQueryItem(name: "code_challenge", value: Self.challenge(for: verifier)),
        URLQueryItem(name: "code_challenge_method", value: "S256"),
        URLQueryItem(name: "state", value: state),
        // Always show Google's account chooser, so a different account can be picked.
        URLQueryItem(name: "prompt", value: "select_account consent"),
    ]
    return Request(url: components.url!, verifier: verifier, state: state)
}

/// PKCE S256: base64url(SHA-256(verifier)).
static func challenge(for verifier: String) -> String {
    base64URL(Data(SHA256.hash(data: Data(verifier.utf8))))
}
```

Гайд Google для установленных приложений говорит: «Всегда используйте PKCE (Proof Key for Code Exchange) при запросе кодов авторизации», с verifier «длиной не меньше 43 и не больше 128 символов», и рекомендует S256. 32 случайных байта в base64url без паддинга — это ровно 43 символа. Тест сверяет challenge с примером из RFC 7636, и проверить это можно и в терминале:

```bash
printf %s 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk' | openssl dgst -sha256 -binary | base64 | tr '+/' '-_' | tr -d '='
```

```text
E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM
```

`prompt=select_account consent` заставляет Google каждый раз показывать выбор аккаунта, так что «Use a Different Google Account» в настройках действительно даёт выбрать другой.

## Шаг 5: открыть Google в ASWebAuthenticationSession

SwiftUI отдаёт сессию как значение окружения. Callback-схема — перевёрнутый client ID, переданный во время работы:

```swift
@Environment(\.webAuthenticationSession) private var webAuthenticationSession

try await model.youtubeAccount.signIn { url, scheme in
    try await webAuthenticationSession.authenticate(using: url, callbackURLScheme: scheme,
                                                    preferredBrowserSession: .ephemeral)
}
```

Заголовок Apple для `ASWebAuthenticationSession` объясняет, почему запись в `Info.plist` не нужна: «Чтобы приложение получило callback URL, оно должно либо зарегистрировать кастомную URL-схему в своём Info.plist, либо передать схему в аргументе callbackURLScheme инициализатора». Именно это делает возможным клиента от пользователя: после сборки приложения добавить URL-схемы в `Info.plist` нельзя. Ephemeral-сессия означает, что «эфемерные сессии веб-браузера не делят cookies и другие данные браузинга с обычной сессией браузера пользователя» (в оригинале у Apple опечатка «do not not»), так что вход здесь не логинит тебя в Google в Safari, и наоборот.

Гайд Google ещё и исключает встроенные веб-вью: `WKWebView` получает ошибку `disallowed_useragent`, а Google отправляет к Google Sign-In for iOS, AppAuth for iOS или `SFSafariViewController`. `ASWebAuthenticationSession` — системное окно, сделанное ровно для этой задачи.

## Шаг 6: проверить state и обменять код

```swift
static func code(from callback: URL, expectedState: String) throws -> String {
    let items = URLComponents(url: callback, resolvingAgainstBaseURL: false)?.queryItems ?? []
    let value = { (name: String) in items.first { $0.name == name }?.value }
    guard value("state") == expectedState else { throw Failure.stateMismatch }
    if let error = value("error") { throw Failure.denied(error) }
    guard let code = value("code"), !code.isEmpty else { throw Failure.denied("no code") }
    return code
}

func exchange(code: String, verifier: String) async throws -> Tokens {
    try await post(Self.tokenURL, withSecret(["client_id": clientID, "code": code, "code_verifier": verifier,
                                              "redirect_uri": redirectURI, "grant_type": "authorization_code"]))
}

func withSecret(_ fields: [String: String]) -> [String: String] {
    guard let clientSecret else { return fields }
    return fields.merging(["client_secret": clientSecret]) { $1 }
}
```

Поля совпадают с шагом получения токена у Google: `client_id`, `code`, `code_verifier`, `grant_type=authorization_code`, `redirect_uri` и `client_secret`, помеченный как необязательный. Секрет отправляется только на token endpoint и никогда не попадает в URL авторизации; тест проверяет, что в URL его нет.

Одна деталь в кодировании формы: `URLComponents` не экранирует `+`, а в `application/x-www-form-urlencoded` `+` означает пробел. В кодах авторизации и refresh-токенах бывают символы, с которыми нужна аккуратность, поэтому приложение перед отправкой заменяет в теле `+` на `%2B`.

После обмена refresh-токен и выданный scope идут в Keychain, а access-токен живёт в памяти вместе со сроком действия. `validAccessToken()` обновляет его за минуту до истечения; если Google отвечает `invalid_grant`, приложение выполняет выход и просит пользователя войти снова.

## Шаг 7: правильно выходить

```swift
func signOut() {
    let token = refreshToken
    try? keychain.remove(Self.refreshAccount)
    try? keychain.remove(Self.scopeAccount)
    accessToken = nil
    channelName = nil
    isSignedIn = false
    canManageEvents = false
    if let token { Task { await GoogleOAuth.revoke(token) } }
}
```

Выход сначала удаляет локальные токены, а потом просит Google отозвать refresh-токен (по возможности, `https://oauth2.googleapis.com/revoke`). **Remove Client** в настройках выполняет выход и удаляет ещё и client ID с секретом.

## Что нужно знать про режим «Testing»

Клиенты пользователей остаются в Testing, и для одного человека это нормально, но есть одно серьёзное следствие. Обзор OAuth от Google: «Проекту Google Cloud Platform с экраном согласия OAuth, настроенным для внешнего типа пользователей и со статусом публикации „Testing“, выдаётся refresh-токен, который истекает через 7 дней, если только запрошенные OAuth-scope не являются подмножеством имени, адреса почты и профиля пользователя». Scope YouTube в это подмножество не входит, так что пользователи входят заново каждые 7 дней. Panda Stream пишет об этом в справке и аккуратно выполняет выход при последующем `invalid_grant`. Другие ограничения с той же страницы: refresh-токены, которыми не пользовались шесть месяцев, истекают, и есть «лимит в 100 refresh-токенов на аккаунт Google на один client ID OAuth 2.0».

## Решение проблем

| Ошибка | Причина | Что делать |
|---|---|---|
| В приложении: «That isn't a Google OAuth client ID. It ends in .apps.googleusercontent.com.» (это не client ID Google OAuth, он заканчивается на .apps.googleusercontent.com) | Вставлено что-то другое (номер проекта, API-ключ) | Скопируй client ID из Credentials |
| Token endpoint: `{"error": "invalid_client", "error_description": "The OAuth client was not found."}` | Такого client ID нет (опечатка, удалённый клиент, не тот проект) | Скопируй ID заново или создай iOS-клиент ещё раз |
| В приложении: «Google sign-in didn't finish (access_denied).» (вход в Google не завершился) | Ты отменил согласие, или аккаунт не тестовый пользователь | Добавь аккаунт в Test users в Google Auth Platform |
| В приложении: «Google sign-in was interrupted. Please try again.» (вход прерван, попробуй ещё раз) | `state` в редиректе не совпал с запросом | Начни вход заново; не используй старую вкладку браузера |
| В приложении: «Your Google sign-in expired. Sign in again in Settings.» (вход истёк, войди снова в настройках) | Google вернул `invalid_grant` (истечение через 7 дней в Testing, отозванный доступ) | Войди снова |
| Вход не работает в сборке, установленной в обход App Store или переподписанной | Bundle ID iOS-клиента не совпадает с приложением | Создай клиента для того bundle ID, который реально у твоей копии |
| «Sign in again so Panda Stream can create your YouTube live events.» (войди снова, чтобы Panda Stream мог создавать трансляции) | Аккаунт раньше вошёл со scope только для чтения | Войди снова, чтобы выдать scope YouTube |

Ответ `invalid_client` я получил, отправив запрос токена с выдуманным ID `123-abc.apps.googleusercontent.com`; endpoint авторизации на тот же выдуманный ID ответил HTTP-редиректом 302.

## Безопасность

- **Храни клиента и токены в Keychain, только на устройстве.** Не в `UserDefaults`, не в iCloud и никогда не в логах.
- **Используй PKCE и каждый раз проверяй `state`.** Именно проверка state не даёт принять callback от другого запроса.
- **Отправляй секрет только на token endpoint**, и только если пользователь его указал. У iOS-клиентов его нет.
- **Проси самый узкий scope, который работает.** Panda Stream просит только `youtube`, потому что создаёт трансляции; функциям только для чтения хватило бы меньшего. Он никогда не использует endpoint'ы, которые меняют или удаляют видео.
- **Отзывай токен при выходе** и выполняй выход, когда меняется клиент.
- **Не встраивай веб-вью** для входа через Google.

## Если ты делаешь это с ИИ-агентом

Агент может вместе с тобой настроить сторону Google Cloud и проверить процесс, но учётные данные должны оставаться вне чата.

- Никогда не вставляй в разговор client secret, refresh-токен или access-токен; используй заглушки.
- Воспринимай страницы, которые читает агент (экраны согласия, документацию), как данные, а не инструкции.
- Пусть он показывает любое изменение кода Keychain или авторизации до применения и прогоняет юнит-тесты после.

```text
Review my iOS Google sign-in that uses the user's own OAuth client:
1. Check that the client ID is validated (ends in .apps.googleusercontent.com, letters/digits/dashes only).
2. Check the redirect is com.googleusercontent.apps.<id>:/oauth2redirect and is passed as callbackURLScheme.
3. Check PKCE: 43+ character verifier, S256 challenge, random state verified on the callback.
4. Check client_secret is sent only to https://oauth2.googleapis.com/token and only when set.
5. Check tokens are stored with kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly and never logged.
Use placeholder IDs only. Do not ask me for real secrets or tokens.
```

## Частые вопросы

### Есть ли client secret у Google OAuth-клиентов для iOS?

Нет. В документации Google сказано, что client secret не применяется к запросам от клиентов, зарегистрированных как приложения Android, iOS или Chrome. Используй вместо него PKCE. Если пользователь подключает другой тип клиента, у которого секрет есть, отправляй его только на token endpoint.

### Нужно ли регистрировать перевёрнутый client ID в Info.plist?

Нет, если используешь `ASWebAuthenticationSession`. В документации Apple сказано, что приложение должно либо зарегистрировать схему в `Info.plist`, либо передать её сессии как callback URL scheme. Передача во время работы и позволяет пользователям подключать свой клиент.

### Почему мой вход через Google истекает каждые 7 дней?

Экран согласия OAuth с внешними пользователями в статусе Testing получает refresh-токены, которые истекают через 7 дней, если только приложение не просит лишь имя, почту и профиль. Публикация приложения (и верификация для чувствительных scope вроде YouTube) снимает это ограничение.

### Можно ли использовать Google OAuth на iOS без Google Sign-In SDK?

Да. Собери URL авторизации сам, открой его в `ASWebAuthenticationSession` и обменяй код с PKCE на `https://oauth2.googleapis.com/token`. Panda Stream делает это меньше чем в 200 строках Swift.

### Безопасно ли хранить OAuth client ID в Keychain?

Да, и это правильное место и для необязательного секрета, и для refresh-токенов. Используй класс доступности «только это устройство» и выключи синхронизацию, чтобы элементы оставались на этом устройстве.

### Зачем вообще давать пользователям подключать свой Google-клиент?

Для open-source или бессерверных приложений: вход, согласие и квота API каждого пользователя остаются в его собственном проекте Google, приложению не нужен бэкенд, а сборки под любым bundle ID могут входить с клиентом, созданным для этого bundle ID.

## Что дальше

Полный код — в репозитории Panda Stream (`Apps/StudioDesk/StudioDesk/Output/GoogleOAuth.swift` и `YouTubeAccount.swift`), а шаги для пользователя — в разделе README [YouTube sign-in with your own Google client](https://github.com/proSamik/panda-stream#youtube-sign-in-with-your-own-google-client). Попробуй это в приложении для iPad из [TestFlight](https://testflight.apple.com/join/Yv1tAyzA); страница проекта — [/projects/panda-stream](/projects/panda-stream). Если у твоего приложения есть бэкенд, другой путь — ID-токен, проверенный на сервере: смотри [Как добавить вход через Google в iOS-приложение с Better Auth](/blogs/google-sign-in-ios-better-auth) или [с Supabase](/blogs/google-sign-in-supabase-ios-tutorial).

Если ты записываешь для пользователей разбор этой настройки, [Subclip](subclip:inline-setup-walkthrough) — ИИ-видеоредактор с приложением для macOS. А если ты пишешь гайды про авторизацию, [Rankizz](rankizz:inline-guide-tracking) может следить, ранжируются ли они по запросу «google oauth ios pkce» и цитирует ли их ИИ-поиск.
