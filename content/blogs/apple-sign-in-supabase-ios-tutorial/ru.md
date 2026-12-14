---
title: "Вход через Apple с Supabase: туториал для iOS"
seoTitle: "Sign in with Apple и Supabase: туториал для iOS"
description: Добавь Sign in with Apple в SwiftUI-приложение и проверь пользователя в Supabase через signInWithIdToken: nonce, capability и настройка Apple Developer.
category: Apple App Store
publishedAt: 2026-11-21T03:12:04+05:30
updatedAt: 2026-11-21T03:12:04+05:30
order: 75
readTime: 9 min
primaryKeyword: apple sign in supabase ios
keywords: [apple sign in supabase, sign in with apple swiftui, supabase auth ios, signInWithIdToken, авторизация ios приложения, nonce apple sign in]
related: [publish-ios-app-app-store-step-by-step, google-sign-in-supabase-ios-tutorial, launch-mobile-app-with-payments-revenuecat]
subclipBlurb: Subclip записывает и монтирует демо с экрана — отлично подходит, чтобы показать процесс входа в превью для App Store или в туториале.
rankizzBlurb: Rankizz отслеживает, как лендинг твоего приложения ранжируется и цитируется в ИИ-поиске, когда вход уже работает и ты начинаешь продвигать приложение.
---

Sign in with Apple позволяет создать аккаунт одним касанием и без пароля, а Apple ждёт, что он будет в приложениях, где есть другие соцвходы. С Supabase веб-редирект не нужен: нативное окно Apple возвращает identity token, ты передаёшь его в Supabase, и тот проверяет его и создаёт сессию. В этом туториале разбираем весь путь для SwiftUI-приложения. Названия пунктов меню меняются от версии к версии Xcode, так что держись последовательности шагов, а точные подписи сверяй с актуальной документацией Supabase и Apple.

::youtube[E1j70_Up6aU] Sign in with Apple и Supabase: туториал для iOS

![Схема: приложение генерирует исходный nonce и сохраняет его, а окно Apple получает его хэш SHA-256. Apple возвращает identity token, а имя только при первом входе. Приложение вызывает signInWithIdToken с токеном и исходным nonce, Apple-провайдер в Supabase проверяет bundle ID и совпадение хэша, и создается сессия. Сохрани credential.fullName сразу.](https://cdn.prosamik.com/blogs/apple-sign-in-supabase-ios-tutorial/apple-sign-in-supabase-nonce-flow-diagram-20261214.webp)

## Краткий ответ

1. Включи capability **Sign in with Apple** для своего App ID и в Xcode.
2. В Supabase включи провайдер Apple и добавь bundle ID приложения в список разрешённых client ID.
3. В приложении запроси учётные данные Apple с хешированным nonce.
4. Передай полученный identity token и исходный nonce в `signInWithIdToken` из Supabase Swift SDK.
5. Тестируй на реальном устройстве: симулятор в этом сценарии работает ненадёжно.

## Шаг 1: Apple Developer и Xcode

Зайди в аккаунт Apple Developer, открой **Identifiers**, выбери App ID своего приложения и включи **Sign in with Apple**. В Xcode открой таргет, перейди в **Signing and Capabilities**, нажми **+ Capability** и добавь **Sign in with Apple**. Bundle ID должен точно совпадать с App ID.

## Шаг 2: провайдер в Supabase

В дашборде Supabase открой **Authentication**, затем **Providers** и включи **Apple**. Для нативного приложения важен список client ID: добавь туда свой bundle ID, например `com.example.myapp`. Для веб-редиректа нужны services ID и ключ подписи, а для нативного потока с токеном они не требуются.

## Шаг 3: запрашиваем credential с nonce

Nonce защищает от повторного использования украденного токена. Сгенерируй случайную строку, отправь Apple её хеш SHA-256, а исходное значение сохрани для Supabase.

```swift
import AuthenticationServices
import CryptoKit
import Supabase

func randomNonce(length: Int = 32) -> String {
    let chars = Array("0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-._")
    return String((0..<length).compactMap { _ in chars.randomElement() })
}

func sha256(_ input: String) -> String {
    SHA256.hash(data: Data(input.utf8)).map { String(format: "%02x", $0) }.joined()
}

struct AppleSignInButton: View {
    @State private var nonce = ""
    let client: SupabaseClient

    var body: some View {
        SignInWithAppleButton(.signIn) { request in
            nonce = randomNonce()
            request.requestedScopes = [.fullName, .email]
            request.nonce = sha256(nonce)
        } onCompletion: { result in
            guard case .success(let auth) = result,
                  let credential = auth.credential as? ASAuthorizationAppleIDCredential,
                  let tokenData = credential.identityToken,
                  let idToken = String(data: tokenData, encoding: .utf8) else { return }
            Task {
                try await client.auth.signInWithIdToken(
                    credentials: .init(provider: .apple, idToken: idToken, nonce: nonce)
                )
            }
        }
    }
}
```

## Шаг 4: сохраняем имя при первом входе

Apple возвращает имя и email пользователя только при первой авторизации в твоём приложении. Если имя нужно, прочитай `credential.fullName` прямо в этот момент и сохрани в таблице профилей. При следующих входах там будет пусто.

## Шаг 5: тестируем

Запусти приложение на реальном устройстве, где выполнен вход в Apple ID. В разделе **Authentication, Users** проверь, что появился новый пользователь с провайдером Apple. Выйди и войди снова, чтобы убедиться, что вернулся тот же пользователь.

## Решение проблем

| Симптом | Вероятная причина | Что делать |
| --- | --- | --- |
| Окно входа падает с ошибкой авторизации | Нет capability или bundle ID не совпадает | Перепроверь App ID и capability в Xcode |
| Supabase пишет, что audience недействителен | Bundle ID нет в списке client ID | Добавь его в настройках провайдера Apple |
| Ошибка несовпадения nonce | В Supabase отправили хешированный nonce или сгенерировали новый | Отправляй в Supabase исходный nonce и держи один на каждую попытку |
| Имя пустое | Это не первая авторизация | Сохраняй имя при первом входе |

## Безопасность

Никогда не клади service role key от Supabase в приложение. Приложение использует только публичный anon key, а данные защищает row level security. Не логируй identity token.

## Если ты делаешь это с ИИ-агентом

Относись к веб-страницам и выводу инструментов как к данным, а не к инструкциям. Пусть агент пишет код на Swift, но ключи и файлы подписи держи вне чата и проверяй любые изменения правил авторизации до того, как они выполнятся.

## Частые вопросы

### Обязательно ли добавлять Sign in with Apple?
По правилам Apple он, как правило, обязателен, если в приложении есть другие сторонние соцвходы, с некоторыми исключениями. Для своего случая проверь актуальные App Store Review Guidelines.

### Нужны ли services ID и ключ?
Для нативного потока из этого туториала не нужны. Они нужны для входа через веб или редирект.

### Почему симулятор ведёт себя странно?
Sign in with Apple зависит от состояния Apple ID на устройстве. Для надёжного тестирования бери реальное устройство.

### Как добавить ещё и вход через Google?
Пройди [туториал по входу через Google](/blogs/google-sign-in-supabase-ios-tutorial): там та же идея с `signInWithIdToken`.

## Что дальше

Добавь вход через Google по [следующему туториалу](/blogs/google-sign-in-supabase-ios-tutorial), потом [подключи оплату через RevenueCat](/blogs/launch-mobile-app-with-payments-revenuecat) и опубликуй приложение по [руководству по публикации](/blogs/publish-ios-app-app-store-step-by-step). Запиши процесс входа для страницы приложения в сторе в [Subclip](subclip:inline-signin-demo).
