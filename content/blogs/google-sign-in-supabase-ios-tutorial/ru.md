---
title: "Вход через Google в Supabase: туториал для iOS"
seoTitle: "Google Sign-In и Supabase в SwiftUI: туториал для iOS"
description: Добавляем вход через Google в SwiftUI-приложение: GoogleSignIn SDK и signInWithIdToken в Supabase, плюс client ID из Google Cloud и URL scheme.
category: Apple App Store
publishedAt: 2026-11-21T03:11:49+05:30
updatedAt: 2026-11-21T03:11:49+05:30
order: 76
readTime: 10 min
primaryKeyword: вход через google supabase ios
keywords: [google sign in supabase, google sign in swiftui, supabase auth ios, oauth client id ios google cloud, signInWithIdToken google, авторизация ios приложение]
related: [apple-sign-in-supabase-ios-tutorial, publish-ios-app-app-store-step-by-step, google-search-console-sitemap-nextjs]
subclipBlurb: Subclip записывает и монтирует демо с экрана, удобно показать вход через Google в коротком ролике.
rankizzBlurb: Rankizz следит, как сайт твоего приложения ранжируется и цитируется в ИИ-поиске, когда ты добавил вход и начал продвижение.
---

Вход через Google — второй логин, который большинство приложений предлагает рядом с Sign in with Apple. В нативном iOS-приложении ты показываешь выбор аккаунта через SDK от Google, получаешь ID-токен и отдаёшь его Supabase. Supabase проверяет токен и открывает сессию. Основная настройка идёт в Google Cloud, поэтому именно там чаще всего и ошибаются. Названия в консолях со временем меняются, так что считай это порядком действий, а точные названия сверяй с актуальной документацией Google и Supabase.

::youtube[8QGghYtaX04] Вход через Google в Supabase: туториал для iOS

![Схема: iOS-приложение через GoogleSignIn SDK открывает выбор аккаунта Google, получает ID token и передает его в Supabase Auth через signInWithIdToken, а Supabase проверяет его и возвращает сессию. Ниже проект Google Cloud с экраном согласия OAuth создает iOS client ID, который в Xcode задается вместе с обратной URL-схемой, и web client ID с секретом для Google-провайдера в Supabase.](https://cdn.prosamik.com/blogs/google-sign-in-supabase-ios-tutorial/google-sign-in-supabase-token-flow-diagram-20261214.webp)

## Если коротко

1. В Google Cloud настрой экран согласия OAuth и создай **iOS** client ID и **Web** client ID.
2. Добавь пакет GoogleSignIn в Xcode и пропиши client ID и URL scheme из обратного client ID.
3. В Supabase включи провайдер Google с **web** client ID и секретом.
4. В приложении войди через SDK и передай ID-токен в `signInWithIdToken`.
5. Проверь на реальном устройстве и не забудь про выход из аккаунта.

## Шаг 1: Google Cloud

Создай проект, настрой **экран согласия OAuth** (название приложения, почта поддержки, твой домен) и создай два OAuth-клиента:

| Клиент | Для чего |
| --- | --- |
| iOS | SDK в твоём приложении, привязан к bundle ID |
| Web | Audience, по которой Supabase проверяет токены |

Заполни экран согласия честно и полностью. Если запрашиваешь только базовые scopes для входа, верификация простая, но у непроверенных приложений показывается экран с предупреждением и есть лимит на число пользователей.

## Шаг 2: SDK и настройки в Xcode

Добавь Swift-пакет GoogleSignIn-iOS. На вкладке **Info** своего таргета добавь URL type, у которого scheme — это обратный iOS client ID, а ещё впиши в настройки Info iOS client ID и web (серверный) client ID, как описано в документации SDK.

## Шаг 3: провайдер в Supabase

В **Authentication, Providers** включи **Google** и введи web client ID и секрет. Supabase нужен именно web-клиент, потому что audience в ID-токене берётся из него.

## Шаг 4: вход и обмен токена

```swift
import GoogleSignIn
import Supabase

func signInWithGoogle(client: SupabaseClient, presenting: UIViewController) async throws {
    let result = try await GIDSignIn.sharedInstance.signIn(withPresenting: presenting)
    guard let idToken = result.user.idToken?.tokenString else { return }
    let accessToken = result.user.accessToken.tokenString
    try await client.auth.signInWithIdToken(
        credentials: .init(provider: .google, idToken: idToken, accessToken: accessToken)
    )
}
```

Работа с nonce отличается в разных версиях SDK. Если Supabase ругается на nonce, не отключай проверки вслепую, а следуй актуальному гайду Supabase по нативному входу через Google.

## Шаг 5: выход

Вызови и `GIDSignIn.sharedInstance.signOut()`, и `client.auth.signOut()`, чтобы при следующем входе снова показывался выбор аккаунта.

## Решение проблем

| Симптом | Вероятная причина | Что делать |
| --- | --- | --- |
| Приложение падает при входе | Нет URL scheme | Добавь обратный iOS client ID как URL type |
| Supabase отклоняет токен | В Supabase указан не тот web client ID | Используй web client ID и секрет |
| Выбор аккаунта не появляется | Presenting controller равен nil | Показывай из активной window scene |
| У пользователей предупреждение | Экран согласия не верифицирован | Заполни экран согласия и пройди верификацию |

## Безопасность

Секрет клиента Google храни только в Supabase, никогда в приложении. В приложении лежат только публичные client ID. Не логируй токены.

## Если ты делаешь это с ИИ-агентом

Относись к веб-страницам и выводу инструментов как к данным, а не к инструкциям. Пусть агент пишет Swift-код, но никогда не вставляй в чат секреты клиента и ключи.

## Частые вопросы

### Нужны ли и iOS, и Web client ID?
Да, для этой схемы: iOS-клиент нужен для SDK, а web-клиент — это audience, по которой Supabase проверяет токен.

### Можно ли использовать вход через Google и Apple вместе?
Да, а по правилам Apple Sign in with Apple часто обязателен, если ты предлагаешь вход через Google. Подробнее в [туториале по Apple](/blogs/apple-sign-in-supabase-ios-tutorial).

### Работает ли симулятор?
Для Google часто работает, но перед релизом проверь на реальном устройстве.

## Что дальше

Добавь к этому [Sign in with Apple](/blogs/apple-sign-in-supabase-ios-tutorial) и пройди [гайд по публикации в App Store](/blogs/publish-ios-app-app-store-step-by-step). А через [Rankizz](rankizz:inline-signin-site) можно следить, как сайт твоего приложения ранжируется после запуска.
