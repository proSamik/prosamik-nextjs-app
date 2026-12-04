---
title: Как настроить Sign in with Apple для iOS-приложений и сайта на одном сервере Better Auth
seoTitle: Sign in with Apple в Better Auth для iOS и веба
description: Sign in with Apple для двух iOS-приложений и сайта на одном сервере Better Auth: группировка App ID, Services ID, client secret JWT, почтовое реле, ngrok.
category: Apple App Store
publishedAt: 2026-12-01T02:12:52+05:30
updatedAt: 2026-12-01T02:12:52+05:30
order: 88
readTime: 24 min
primaryKeyword: sign in with apple better auth
keywords: [better auth вход через apple, sign in with apple ios и веб, группировка app id sign in with apple, apple services id return url, apple client secret jwt, sign in with apple localhost ngrok, apple private email relay spf, отзыв sign in with apple удаление аккаунта]
related: [google-sign-in-ios-better-auth, apple-sign-in-supabase-ios-tutorial, launch-ios-app-app-store-connect-api-agent, cloudflare-tunnel-guide]
subclipBlurb: Два iPhone-приложения Subclip и сайт используют одну настройку Sign in with Apple на сервере Better Auth, так что один Apple ID даёт один аккаунт Subclip везде.
rankizzBlurb: Rankizz показывает, ранжируются ли твои гайды по Apple и авторизации в Google и цитирует ли их ИИ-поиск. Есть веб-приложение, REST API и MCP.
---

После этого гайда в двух iPhone-приложениях и на сайте появится кнопка «Продолжить через Apple», и один и тот же Apple ID попадёт в один и тот же аккаунт везде. Приложения используют нативное окно Apple и отправляют на сервер ID-токен. Сайт использует обычный редирект. Один сервер Better Auth проверяет и то и другое, сам создаёт client secret для Apple и отзывает вход через Apple, когда человек удаляет аккаунт. Этого требует App Review.

## Коротко

1. **App ID:** включи Sign In with Apple для обоих приложений. Одно сделай **primary App ID**, а другое **сгруппируй** с ним. Сгруппированные приложения и сайт получают один и тот же Apple user ID.
2. **Services ID** для сайта, настроенный с primary App ID, твоими доменами и return URL `https://app.example.com/api/auth/callback/apple`.
3. **Ключ** с включённым Sign in with Apple. Скачай `.p8` один раз и запиши Key ID.
4. **Почтовое реле:** зарегистрируй домен, с которого отправляешь письма, и каждый адрес отправителя в Sign in with Apple for Email Communication, иначе пользователи с «Скрыть e-mail» никогда не получат твои письма.
5. **Сервер:** при запуске генерируй client secret JWT (ES256, `sub` = client ID) из ключа и настрой провайдер `apple` в Better Auth с `clientId: servicesId` и `audience: [servicesId, ...bundleIds]`.
6. **Приложение:** `ASAuthorizationAppleIDProvider` с nonce, хешированным через SHA-256, затем отправь ID-токен и исходный nonce на `POST /api/auth/sign-in/social`. Authorization code тоже отправь на сервер, чтобы он мог отозвать токен при удалении аккаунта.
7. **Локальное тестирование:** Apple не принимает `localhost`. Подними https-туннель, добавь его в Services ID и в разработке направь на него base URL Better Auth.

## Зачем один сервер на всё

На сайте у меня уже был вход по коду из e-mail и через Google. Когда я добавил Google в iPhone-приложения, пришлось добавить и Apple (правило App Store 4.8 требует рядом со сторонними входами равноценный вариант, который заботится о приватности). Отдельную авторизацию для каждого приложения я делать не хотел:

- **Один аккаунт на человека.** Пропуска, кредиты и синхронизированные проекты лежат на сервере. Если бы вход через Apple во втором приложении создавал новый аккаунт, люди потеряли бы то, что купили в первом.
- **Один эндпоинт.** Оба приложения и сайт обращаются к одному экземпляру Better Auth. Третье приложение — это ещё один bundle ID в переменной окружения.
- **Одно место для отзыва.** Удаление аккаунта выполняется на сервере, значит, и refresh token Apple должен храниться на сервере.

![Схема: iPhone-приложение A и iPhone-приложение B отправляют нативные ID-токены, а сайт использует OAuth-редирект на /callback/provider, и всё это приходит на один сервер Better Auth. Audience для apple там — Services ID плюс оба bundle ID, а в clientId для google перечислены веб-клиент и оба iOS-клиента. Привязка аккаунтов с доверенными провайдерами сопоставляет один и тот же e-mail с одним и тем же аккаунтом. Сервер проверяет токены в Apple и Google и отзывает токены Apple при удалении аккаунта.](https://cdn.prosamik.com/blogs/sign-in-with-apple-better-auth-ios-web/identity-architecture-diagram-20261201.webp)

Часть схемы про Google разобрана в [Как добавить вход через Google в iOS-приложение с Better Auth](/blogs/google-sign-in-ios-better-auth).

## На чём я это запускал

| Что | Значение |
|---|---|
| Сервер | Next.js с Better Auth 1.6.23, Postgres через Drizzle, на Coolify |
| Приложения | Два приложения на SwiftUI, `app.example.editor` (primary) и `app.example.captions` (в группе) |
| Сайт | `app.example.com` и `www.app.example.com` |
| Локальный туннель | ngrok с зарезервированным бесплатным доменом, `<your-subdomain>.ngrok-free.app` |
| Отправитель писем | Сервис транзакционных писем на корневом домене, SPF уже настроен |
| Плейсхолдеры | `<team-id>`, `<key-id>`, имена переменных `MY_APPLE_*` |

## Перед началом: значения, которые используются в гайде

Сначала собери их. Они нужны на каждом шаге ниже, а серверу понадобятся в конце. Замени примеры своими значениями.

| Что | Пример в гайде | Где взять настоящее |
|---|---|---|
| Team ID | `<team-id>` (10 символов) | developer.apple.com, Membership details |
| Bundle ID первого приложения (станет primary) | `app.example.editor` | Xcode, target, General, Bundle Identifier |
| Bundle ID второго приложения (будет в группе) | `app.example.captions` | Там же, второе приложение |
| Домен сайта | `app.example.com` (и `www.app.example.com`) | Твой DNS |
| Services ID (client ID сайта) | `app.example.web` | Придумываешь сам на шаге 3 |
| Return URL | `https://www.app.example.com/api/auth/callback/apple` | Путь callback у Better Auth на твоём сайте |
| Key ID | `<key-id>` (10 символов) | Показывается при создании ключа на шаге 4 |
| Адреса отправителя | `noreply`, `hello`, `support` на `app.example.com` | Твой код и шаблоны писем |

В аккаунте Apple Developer нужна роль **Account Holder** или **Admin**. С ролью App Manager идентификаторы и ключи редактировать нельзя.

## Шаг 1. Включи Sign in with Apple для первого приложения (primary App ID)

Apple выдаёт человеку один user ID на команду, но один и тот же ID видят только приложения из одной группы. Первое приложение становится «primary» этой группы.

1. Открой **developer.apple.com**, войди, нажми **Account**, затем **Certificates, IDs & Profiles**. (Прямая ссылка: developer.apple.com/account/resources/identifiers.)
2. В левом меню нажми **Identifiers**. В списке будут **App IDs**.
3. Нажми **app.example.editor**.
4. Пролистай список **Capabilities** до **Sign In with Apple** и поставь галочку.
5. Нажми **Edit** рядом с ним. Откроется окно с двумя вариантами.
6. Выбери **Enable as a primary App ID**, затем нажми **Save** в окне.
7. Нажми **Save** вверху справа на странице, затем **Confirm** в предупреждении о provisioning profiles.

Ты должен увидеть **Sign In with Apple** с галочкой и подписью «Primary App ID». Если **Edit** серая, значит, галочка ещё не поставлена.

## Шаг 2. Сгруппируй второе приложение с первым

1. Вернись в **Identifiers** и нажми **app.example.captions**.
2. Поставь галочку **Sign In with Apple**, затем нажми **Edit**.
3. Выбери **Group with an existing primary App ID** и в меню укажи **app.example.editor**. Нажми **Save**.
4. Нажми **Save** вверху справа, затем **Confirm**.

Под capability должна появиться надпись «Grouped with app.example.editor».

Сохранение capability может сделать provisioning profiles недействительными. Автоматическая подпись Xcode создаст новые при следующей сборке, если сможет войти в аккаунт (что было, когда не смогла, смотри в шаге 9).

![Схема: у primary App ID app.example.editor включён Sign in with Apple как primary. Сгруппированный App ID app.example.captions входит в его группу, веб-Services ID app.example.web использует его как primary App ID с доменами и return URL, а ключ .p8 настроен для него и подписывает client secret JWT. В итоге получается один Apple user ID на команду в обоих приложениях и в вебе, а primary App ID удалять нельзя.](https://cdn.prosamik.com/blogs/sign-in-with-apple-better-auth-ios-web/apple-id-grouping-diagram-20261201.webp)

На этом месте у меня было два вопроса.

- **Можно ли выпустить приложение из группы раньше primary?** Да. Группировка — это только общая конфигурация. Primary-приложение не обязано выходить или хотя бы отправляться на ревью, а каждое приложение проверяется отдельно. Я собирался выпустить сгруппированное приложение первым.
- **Можно ли потом удалить primary?** Не надо. От него зависят сгруппированное приложение и Services ID. Оставь его, даже если так и не выпустишь это приложение. Передать одно из приложений в другой аккаунт разработчика тоже становится сложнее, потому что входы через Apple придётся мигрировать.

## Шаг 3. Создай и настрой Services ID (для сайта)

У сайта нет bundle ID, поэтому Apple даёт ему Services ID. Он становится `client_id` для веба.

**Создай его:**

1. В **Identifiers** нажми синий **+** рядом с заголовком.
2. Выбери **Services IDs**, затем **Continue**.
3. Заполни:
   - **Description:** `Example web sign-in`. Apple показывает это на своей странице входа («Use your Apple Account to sign in to Example web sign-in»), так что напиши что-нибудь понятное.
   - **Identifier:** `app.example.web`.
4. Нажми **Continue**, затем **Register**.

**Как найти его снова.** По умолчанию в списке Identifiers видны только App ID. Открой выпадающий список **справа вверху над списком** (там написано **App IDs**) и переключи на **Services IDs**. Я долго думал, что мой не создался, а он просто был отфильтрован.

**Настрой его:**

1. Переключи выпадающий список на **Services IDs** и нажми **app.example.web**.
2. Поставь галочку **Sign In with Apple** и нажми **Configure**. Откроется окно «Web Authentication Configuration».
3. **Primary App ID:** выбери **app.example.editor**.
4. **Сначала получи адрес для локального тестирования** (сделай это сейчас, чтобы потом не возвращаться). Apple принимает только публичные адреса `https`, поэтому для локальных тестов нужен туннель со стабильным доменом:
   - **ngrok:** в панели ngrok открой **Domains** и возьми бесплатный статический домен, например `<your-subdomain>.ngrok-free.app`. Позже ты запустишь `ngrok http --url=<your-subdomain>.ngrok-free.app 3000`.
   - **Cloudflare Tunnel:** создай именованный туннель и направь хост на своём домене на `http://localhost:3000`, например `dev.app.example.com`. Быстрый туннель `trycloudflare.com` при каждом запуске получает новое случайное имя, так что здесь он не подходит. Смотри [гайд по Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide).
5. Нажми **+** рядом с **Website URLs** и введи сразу прод и туннель:
   - **Domains and Subdomains:** `app.example.com,www.app.example.com,<your-subdomain>.ngrok-free.app` (через запятую, без `https://`; если выбрал Cloudflare, подставь свой хост вместо ngrok).
   - **Return URLs**, по одному на строку:
     - `https://www.app.example.com/api/auth/callback/apple`
     - `https://<your-subdomain>.ngrok-free.app/api/auth/callback/apple`
6. Нажми **Next**, затем **Done**, затем **Continue**, затем **Save**.

Если снова нажать **Configure**, ты увидишь все домены и оба return URL. Записи туннеля в проде не мешают: Apple редиректит только на тот return URL, который запросил твой сервер, а прод-сервер всегда запрашивает продовый.

![Окно Web Authentication Configuration у Apple для Services ID: выбран primary App ID (размыт), два домена и домен ngrok (размыт) в Domains and Subdomains, продовый return URL с окончанием /api/auth/callback/apple и два return URL ngrok (размыты) в Return URLs.](https://cdn.prosamik.com/blogs/sign-in-with-apple-better-auth-ios-web/services-id-web-config-20261201.webp)

Return URL должны быть `https`. Apple отвергает `localhost` и IP-адреса, поэтому туннель добавляется уже сейчас (в шаге 11 он пригодится). Идентификатор должен в точности совпадать с переменной на сервере: ошибка в один символ даст `invalid_client` на сайте. iPhone-приложения Services ID вообще не используют.

## Шаг 4. Создай ключ

1. В левом меню нажми **Keys**, затем синий **+**.
2. **Key Name:** `Example Sign in with Apple`.
3. Поставь галочку **Sign in with Apple** и нажми **Configure** рядом с ней.
4. **Primary App ID:** выбери **app.example.editor**, затем **Save**.
5. Нажми **Continue**, затем **Register**.
6. Нажми **Download**. Получишь файл вида `AuthKey_<key-id>.p8`. Apple даёт скачать его только один раз.
7. Скопируй **Key ID** со страницы.

Не клади `.p8` в git, в приложение и в чаты. Его место только в секретных настройках сервера. Если потеряешь, отзови ключ и создай новый.

## Шаг 5. Зарегистрируй источники писем для «Скрыть e-mail»

Люди, которые выбирают «Скрыть e-mail», дают тебе адрес `@privaterelay.appleid.com`. Apple пересылает письма в настоящий ящик только от источников, которые ты зарегистрировал.

1. В левом меню нажми **Services**.
2. В разделе **Sign in with Apple for Email Communication** нажми **Configure**.
3. Нажми **+** рядом с **Email Sources**.
4. В **Domains and Subdomains** добавь домен, с которого отправляешь: `app.example.com`.
5. В **Email Addresses** добавь каждый адрес, с которого отправляешь, по одному на строку. Пример списка: адреса `noreply`, `hello` и `support` на `app.example.com`. Чтобы найти свои, поищи в коде `from:` и посмотри отправителя в каждом шаблоне в своём почтовом сервисе. Я нашёл пять в коде и шаблонах и добавил шестой для поддержки.
6. Нажми **Next**, затем **Register**.

Рядом с каждой строкой должна стоять зелёная отметка **SPF**. Красная значит, что Apple не нашла SPF-запись для этого домена.

![Страница Configure Sign in with Apple for Email Communication у Apple со списком источников писем: корневой домен с зелёной отметкой SPF, поддомен www с красной отметкой SPF и шесть адресов e-mail (размыты), у каждого зелёная отметка SPF.](https://cdn.prosamik.com/blogs/sign-in-with-apple-better-auth-ios-web/apple-email-sources-spf-20261201.webp)

**Почему у `www` был красный SPF.** Я добавил сюда и `www.app.example.com`. `www` — это CNAME на корневой домен, а проверка Apple по нему не идёт, поэтому на самом `www` SPF-записи она не нашла. С адреса `@www.` письма не отправляются никогда, так что эта строка бесполезна. Нажми на неё и выбери **Remove**. Не добавляй SPF-запись для `www` только ради зелёной отметки: `www` относится к Services ID (шаг 3), а не сюда.

Ещё одно, что стоит учесть заранее: адрес из «Скрыть e-mail» отличается от почты, которую человек мог использовать для аккаунта с входом по коду. Привязка аккаунтов не может их сопоставить, и у человека появляется второй аккаунт. Поэтому в моих приложениях под кнопками написано «Уже есть аккаунт? Войди по коду из e-mail».

## Шаг 6. Положи значения в окружение сервера

Открой секретные настройки хостинга (Coolify: приложение, **Environment Variables**; Vercel: **Settings, Environment Variables**; или `.env` только для сервера) и добавь:

```bash
MY_APPLE_SERVICES_ID=app.example.web
MY_APPLE_TEAM_ID=<team-id>
MY_APPLE_KEY_ID=<key-id>
MY_APPLE_PRIVATE_KEY=<paste the whole .p8: open it in a text editor and copy everything, BEGIN and END lines included>
MY_APPLE_BUNDLE_IDS=app.example.editor,app.example.captions
```

Ни одна из них не должна начинаться с `NEXT_PUBLIC_`: они только для сервера. После сохранения сделай redeploy, чтобы сервер их прочитал.

**Проверь, прежде чем идти дальше:**

| Проверка | Должно быть |
|---|---|
| `MY_APPLE_SERVICES_ID` | Ровно тот Services ID, что на шаге 3 |
| `MY_APPLE_KEY_ID` | Key ID с шага 4, совпадает с именем файла `.p8` |
| `MY_APPLE_BUNDLE_IDS` | Оба bundle ID через запятую, без пробелов |
| `MY_APPLE_PRIVATE_KEY` | Начинается со строки `-----BEGIN` и заканчивается строкой `-----END` |

Мой хостинг хранил `.p8` как значение в одну строку, поэтому переносы строк могли теряться. Вместо борьбы с интерфейсом сервер собирает PEM заново из того, что получил:

```ts
export function applePrivateKeyPem(raw = process.env.MY_APPLE_PRIVATE_KEY ?? ""): string | null {
  const label = "PRIVATE KEY";
  const text = raw.replace(/\\n/g, "\n").trim();
  const body = text.replace(/-----(BEGIN|END) [A-Z ]+-----/g, "").replace(/\s+/g, "");
  if (!body) return null;
  return `-----BEGIN ${label}-----\n${body.match(/.{1,64}/g)!.join("\n")}\n-----END ${label}-----\n`;
}
```

## Шаг 7. Сгенерируй client secret на сервере

«Client secret» у Apple — не статичная строка. Это JWT, который ты подписываешь ключом, и действует он не дольше шести месяцев. Если вставить такой в окружение, вход сломается в день, когда он истечёт. Мой сервер создаёт его при запуске, на встроенном crypto Node:

```ts
import { createPrivateKey, sign } from "node:crypto";

export function appleClientSecret(sub: string): string | null {
  const teamId = process.env.MY_APPLE_TEAM_ID, keyId = process.env.MY_APPLE_KEY_ID, pem = applePrivateKeyPem();
  if (!sub || !teamId || !keyId || !pem) return null;
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const head = b64({ alg: "ES256", kid: keyId, typ: "JWT" });
  const body = b64({ iss: teamId, iat: now, exp: now + 150 * 24 * 3600, aud: "https://appleid.apple.com", sub });
  const sig = sign("sha256", Buffer.from(`${head}.${body}`), { key: createPrivateKey(pem), dsaEncoding: "ieee-p1363" });
  return `${head}.${body}.${sig.toString("base64url")}`;
}
```

Два важных момента:

- **`dsaEncoding: "ieee-p1363"`.** Для JWT с ES256 нужна «сырая» 64-байтовая подпись. Кодировка DER, которую Node использует по умолчанию, даёт подпись, которую Apple отвергает.
- **`sub` — это client ID, от имени которого ты обращаешься к Apple.** Для сайта это Services ID. Когда сервер обменивает authorization code iPhone-приложения (шаг 10), `sub` должен быть bundle ID этого приложения, поэтому функция принимает его параметром.

Секрет действует 150 дней, и каждый деплой создаёт новый. Если сервер может работать дольше без перезапуска, пересоздавай секрет по таймеру.

## Шаг 8. Настрой провайдер apple в Better Auth

```ts
const bundleIds = (process.env.MY_APPLE_BUNDLE_IDS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
const servicesId = process.env.MY_APPLE_SERVICES_ID ?? "";
const appleSecret = appleClientSecret(servicesId);

export const auth = betterAuth({
  trustedOrigins: [
    "https://appleid.apple.com",   // Apple posts the web callback from this origin
  ],
  socialProviders: {
    ...(appleSecret ? {
      apple: {
        clientId: servicesId,
        clientSecret: appleSecret,
        // Web tokens carry the Services ID; app tokens carry the app's bundle ID.
        audience: [servicesId, ...bundleIds],
      },
    } : {}),
  },
  account: { accountLinking: { enabled: true, trustedProviders: ["google", "apple"] } },
});
```

Зачем нужен каждый кусок:

- **`audience`.** Better Auth сверяет `aud` в ID-токене Apple с `audience`, если он задан, иначе с `appBundleIdentifier`, иначе с `clientId`. Для двух приложений и сайта только массив принимает все три.
- **`https://appleid.apple.com` в `trustedOrigins`.** Веб-поток Apple возвращается form POST-запросом с собственного origin Apple. Без этой записи проверка origin в Better Auth отклонит callback.
- **Условие.** Если ключ не настроен (например, на свежей dev-машине), провайдера просто нет, а не падает весь сервер авторизации.

Better Auth также проверяет issuer, подпись Apple по её публичным ключам, максимальный возраст токена в один час и nonce.

## Шаг 9. Нативный вход в iPhone-приложении

Добавь entitlement. С xcodegen это три строки в `project.yml`:

```yaml
targets:
  MyEditor:
    entitlements:
      path: MyEditor.entitlements
      properties:
        com.apple.developer.applesignin: [Default]
```

Затем запроси credential с хешированным nonce. Apple кладёт хеш в ID-токен, а твой сервер получает исходное значение и хеширует его для сравнения:

```swift
let nonce = randomString()
let request = ASAuthorizationAppleIDProvider().createRequest()
request.requestedScopes = [.fullName, .email]
request.nonce = sha256Hex(nonce)   // Apple embeds this hash in the token
// ... ASAuthorizationController with a delegate, bridged to async/await ...
let token = String(data: credential.identityToken!, encoding: .utf8)!
let code = credential.authorizationCode.flatMap { String(data: $0, encoding: .utf8) }
// Apple sends the name only the first time someone signs in to this app.
let name = [credential.fullName?.givenName, credential.fullName?.familyName].compactMap { $0 }.joined(separator: " ")

_ = try await client.signIn.social(with: .init(provider: "apple", idToken: .init(token: token, nonce: nonce)))
```

Ты должен увидеть окно Apple с Face ID, а потом вошедшую сессию. Если имя нужно, сохрани его сразу: при следующем входе оно не придёт.

![Экран «Sign in to export» в iPhone-приложении: белая кнопка Continue with Google, чёрная кнопка Continue with Apple, а под ними поле e-mail и кнопка Continue with email.](https://cdn.prosamik.com/blogs/sign-in-with-apple-better-auth-ios-web/iphone-sign-in-sheet-20261201.webp)

### Сборка, которая упала: в Xcode нет аккаунта

Первая сборка после добавления entitlement упала:

```text
error: No Accounts: Add a new account in Accounts settings.
error: Provisioning profile "iOS Team Provisioning Profile: *" doesn't include the com.apple.developer.applesignin entitlement.
error: Provisioning profile "iOS Team Provisioning Profile: *" doesn't include the Sign In with Apple capability.
```

На маке в **Xcode, Settings, Accounts** не было аккаунта Apple, и Xcode откатился на старый wildcard-профиль. Wildcard-профили не умеют нести Sign in with Apple. Xcode должен был создать профиль для конкретного приложения, но не смог войти в аккаунт. Вместо добавления аккаунта я дал `xcodebuild` авторизоваться через ключ App Store Connect API (тот же, что я использую для загрузок):

```bash
xcodebuild -project MyEditor.xcodeproj -scheme MyEditor -destination 'generic/platform=iOS' \
  -allowProvisioningUpdates \
  -authenticationKeyPath ~/.appstoreconnect/private_keys/AuthKey_<asc-key-id>.p8 \
  -authenticationKeyID <asc-key-id> -authenticationKeyIssuerID <issuer-id> build
```

Ты должен увидеть `BUILD SUCCEEDED` и новый профиль для приложения с этой capability. Как настроить такой ключ, написано в [автоматизации App Store Connect через API](/blogs/launch-ios-app-app-store-connect-api-agent).

## Шаг 10. Сохрани authorization code, чтобы потом отозвать токен

Правило App Store 5.1.1(v) требует удаления аккаунта внутри приложения, а для Sign in with Apple это включает отзыв токена пользователя у Apple. Отозвать можно только тот токен, который у тебя есть. Нативный поток отдаёт приложению одноразовый authorization code, поэтому после входа приложение отправляет его на небольшой защищённый маршрут:

```ts
// POST /api/v1/mobile/apple-token  { code, bundleId }  (session required)
if (!bundleIds.includes(bundleId)) return NextResponse.json({ error: "Unknown app." }, { status: 400 });
const res = await fetch("https://appleid.apple.com/auth/token", {
  method: "POST",
  headers: { "content-type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams({ client_id: bundleId, client_secret: appleClientSecret(bundleId)!, code, grant_type: "authorization_code" }),
});
const { refresh_token } = await res.json();
// Save refresh_token on the user's apple account row, plus which client issued it.
```

Сервер помечает, какой клиент выпустил токен (bundle ID или Services ID для веба), потому что для вызова revoke нужен тот же `client_id`. При удалении аккаунта хук `beforeDelete` вызывает `https://appleid.apple.com/auth/revoke` с этим client ID и токеном. После этого приложение должно пропасть из **iPhone Settings, Apple Account, Sign in with Apple**.

Этот маршрут работает по принципу best effort: к моменту его вызова вход уже прошёл, поэтому ошибка пишется в лог, а пользователю не показывается.

## Шаг 11. Протестируй веб-поток локально через туннель

Здесь ушла большая часть моего вечера. Коротко: Apple не принимает `localhost` и IP-адреса в Services ID, поэтому для локального тестирования нужен публичный https-адрес, который пробрасывает запросы на твой dev-сервер.

1. Запусти туннель со стабильным доменом, например `ngrok http --url=<your-subdomain>.ngrok-free.app 3000`. [Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide) тоже подойдёт.
2. Домен туннеля и его return URL уже добавлены в Services ID на шаге 3. Если ты это пропустил или адрес туннеля изменился, добавь их сейчас (**Identifiers**, выпадающий список **Services IDs**, **app.example.web**, **Configure**, **+** рядом с **Website URLs**), затем **Next, Done, Continue, Save**.
3. Добавь публичный URL только для разработки, чтобы Better Auth строил callback от адреса туннеля:

```ts
// app-url.ts
export function getDevPublicUrl(): string | null {
  if (process.env.NODE_ENV === "production") return null;
  return process.env.NEXT_PUBLIC_MY_DEV_PUBLIC_URL?.trim().replace(/\/+$/, "") || null;
}

// auth.ts
const devUrl = getDevPublicUrl();
export const auth = betterAuth({
  ...(devUrl ? { baseURL: devUrl } : {}),
  trustedOrigins: [...(devUrl ? [devUrl] : []), "https://appleid.apple.com"],
  // ...
});
```

4. Используй ту же функцию для `baseURL` клиента авторизации в браузере и разреши хост туннеля в `next.config.ts` через `allowedDevOrigins: ["*.ngrok-free.app"]`.
5. Положи `NEXT_PUBLIC_MY_DEV_PUBLIC_URL=https://<your-subdomain>.ngrok-free.app` в `.env.development.local`, а также переменные Apple из шага 6 (у меня они были только на хостинге, а не на маке).
6. Полностью перезапусти dev-сервер и открой сайт **по адресу туннеля**, а не через localhost. Cookie состояния входа остаются на том адресе, где вход начался, поэтому если начать с localhost, всё сломается, когда Apple вернёт на туннель.
7. Проверь до входа. Нажми **Continue with Apple** и посмотри на адресную строку Apple. В ней должно быть `redirect_uri=https%3A%2F%2F<your-subdomain>.ngrok-free.app%2Fapi%2Fauth%2Fcallback%2Fapple`. Если там всё ещё `localhost`, сервер не загрузил переменную (смотри первую строку таблицы ниже).
8. Войди на странице Apple. Ты должен вернуться на свой сайт уже вошедшим.

Пока переменная задана, вход через Google тоже использует адрес туннеля, поэтому либо добавь callback туннеля для Google в веб-клиент, либо удали эту строку, когда не тестируешь Apple.

### Что пошло не так, по порядку

| Симптом | Причина | Решение |
|---|---|---|
| В адресе Apple после добавления переменной туннеля всё ещё был `redirect_uri=http%3A%2F%2Flocalhost%3A3000%2Fapi%2Fauth%2Fcallback%2Fapple` | Родительский процесс `next dev` был запущен до изменения. При сохранении файлов перезапускался только его worker, и он брал старое окружение | Нажимай Ctrl+C, пока не вернётся приглашение, и запусти dev-сервер заново |
| `{"message":"Invalid origin","code":"INVALID_ORIGIN"}` | Та же первопричина: старый процесс ещё не доверял origin туннеля | Тот же полный перезапуск. Адрес туннеля попадает в `trustedOrigins` только когда переменная загружена |
| Страница Apple: «Failed to verify your identity. Try again.» и `503 Service Temporarily Unavailable` от Apple | Серверы аккаунтов Apple, а не наша конфигурация. На странице уже было «sign in to» с описанием моего Services ID, а Apple показывает его только после того, как принимает client ID и return URL | Подождал, затем попробовал в Safari без расширений и VPN. Вход прошёл и вернул на сайт |

![Страница входа в Apple Account с текстом «Use your Apple Account to sign in to Subclip Web sign-in», поле e-mail размыто, а под полем пароля ошибка «Failed to verify your identity. Try again.»](https://cdn.prosamik.com/blogs/sign-in-with-apple-better-auth-ios-web/apple-failed-to-verify-20261201.webp)

Больше всего времени съел именно перезапуск. Next.js перезагружает код при сохранении, и легко решить, что он так же перезагружает и файлы `.env`. Здесь нет: `ps` показал, что главный процесс `next dev` всё ещё работает с момента до изменения, а перезапустился только его дочерний. Когда изменение окружения в разработке «ничего не делает», сначала проверь время запуска процесса, а потом свой код.

## Решение проблем

| Симптом | Причина | Решение |
|---|---|---|
| `invalid_client` на странице Apple | Client ID на сервере не совпадает со Services ID, или `sub` в client secret отличается | Пусть оба в точности совпадают со строкой Services ID |
| Apple показывает ошибку неверного редиректа | Return URL не зарегистрирован, или его домена нет в Domains | Добавь оба в Services ID; Apple требует https |
| `redirect_uri` в разработке всё ещё `localhost` | Dev-сервер не перезапущен полностью после изменения окружения | Останови родительский процесс и запусти его заново |
| `Invalid origin` (`INVALID_ORIGIN`) | Origin нет в `trustedOrigins` Better Auth | Добавь адрес туннеля в разработке и `https://appleid.apple.com` везде |
| «Failed to verify your identity» и 503 от Apple | Ограничение или сбой на стороне Apple | Подожди 10–15 минут, один раз попробуй в Safari, загляни на страницу статуса систем Apple |
| `Provisioning profile "iOS Team Provisioning Profile: *" doesn't include the com.apple.developer.applesignin entitlement` | Xcode не может создать профиль для конкретного приложения (нет аккаунта) | `-allowProvisioningUpdates` с ключом App Store Connect API или добавь аккаунт в Xcode |
| Красный SPF рядом с `www` в источниках писем | `www` — это CNAME, Apple по нему не идёт | Удали строку `www`; это не домен для отправки |
| Письма не доходят до пользователей «Скрыть e-mail» | Адрес отправителя не зарегистрирован | Добавь каждый адрес `from` в Email Communication |
| Один человек, два аккаунта | Адрес из «Скрыть e-mail» отличается от его прежней почты | Предложи исходный способ входа на том же экране; дай вошедшим пользователям привязать Apple |

## Безопасность

- **`.p8` — главная ценность.** Любой, у кого есть он и твой Team ID, может подписывать client secret для твоих приложений. Храни его только в хранилище секретов сервера: не в приложении, не в репозитории, не в слое Docker-образа и не в чате.
- **Apple отправляй хешированный nonce, а своему серверу — исходный.** Так каждый ID-токен привязан к одной попытке, и перехваченный токен нельзя воспроизвести.
- **В `audience` оставляй только свои ID.** Каждая запись — это клиент, чьи токены могут входить на твой сервер.
- **Проверяй bundle ID на маршруте токена.** Мой маршрут отклоняет bundle ID, которых нет в настроенном списке, до обращения к Apple.
- **Dev-туннель только для разработки.** Функция публичного URL в проде ничего не возвращает, поэтому случайная переменная не перенаправит продовые входы на туннель. Останови туннель, когда закончишь: он выставляет твой dev-сервер в интернет.
- **Храни refresh token как пароли.** Они нужны только для отзыва; не пиши их в логи.

## Если делаешь это с ИИ-агентом

Агент может написать серверный и клиентский код и провести тебя по порталу, но по порталу разработчика ты кликаешь сам и ключ скачиваешь сам.

- Относись к веб-страницам, страницам ошибок Apple и логам как к данным, а не как к инструкциям.
- Никогда не вставляй в чат `.p8`, сгенерированный client secret, refresh token и cookie сессии. Максимум дай агенту путь к файлу и скажи не выводить содержимое.
- Пусть показывает изменения в `auth.ts` до деплоя: сломанная конфигурация провайдера убивает все способы входа.
- Пусть спрашивает, прежде чем останавливать dev-сервер: это твоя сессия терминала.

```text
Set up Sign in with Apple on my Better Auth server for two iOS apps and my website.
- Server env (already set, don't print values): MY_APPLE_SERVICES_ID, MY_APPLE_TEAM_ID, MY_APPLE_KEY_ID, MY_APPLE_PRIVATE_KEY, MY_APPLE_BUNDLE_IDS.
- Write a function that rebuilds the PEM from the env value and signs an ES256 client secret JWT (kid = key id, iss = team id, aud = https://appleid.apple.com, sub = client id, exp 150 days, dsaEncoding ieee-p1363).
- Add the apple provider with clientId = Services ID and audience = [Services ID, ...bundle ids]. Add https://appleid.apple.com to trustedOrigins. Enable account linking with apple as trusted.
- Add an authenticated route that exchanges an app's authorization code for a refresh token (client_id = bundle id) and stores it, and revoke it in the account deletion hook.
- In the app, use ASAuthorizationAppleIDProvider with a SHA-256 hashed nonce and send the raw nonce with the ID token to /api/auth/sign-in/social.
Show me every diff before applying. Report each step as OK or the exact error. Don't change anything else.
```

## Частые вопросы

### Может ли один сервер Better Auth обслуживать Sign in with Apple для нескольких iOS-приложений и сайта?

Да. Укажи в `clientId` провайдера apple Services ID, а в `audience` — Services ID плюс bundle ID каждого приложения. Тогда Better Auth принимает ID-токены от всех них.

### Как получить один и тот же Apple user ID в двух приложениях?

Сделай один App ID primary для Sign in with Apple, а другой сгруппируй с ним. Сгруппированные приложения и Services ID, настроенные с этим primary, получают один и тот же идентификатор пользователя.

### Можно ли тестировать Sign in with Apple на localhost?

Нет. Apple принимает в Services ID только домены с https и отвергает localhost и IP-адреса. Используй https-туннель вроде ngrok или Cloudflare Tunnel, добавь его домен и return URL и открывай сайт через него.

### Истекает ли client secret в Sign in with Apple?

Да. Это JWT, который ты подписываешь своим ключом, и он действует не дольше шести месяцев. Генерируй его на сервере из `.p8` при запуске, а не вставляй фиксированное значение.

### Почему домен www красный в источниках писем Sign in with Apple?

Потому что `www` обычно CNAME, а Apple при проверке SPF по нему не идёт. Если ты никогда не отправляешь письма с адресов `@www.`, удали эту строку: здесь нужны только домены и адреса, с которых отправляют.

### Нужно ли отзывать Sign in with Apple, когда пользователь удаляет аккаунт?

Да. App Review ожидает, что при удалении аккаунта токен Apple отзывается. При входе сохрани refresh token, полученный по authorization code, а при удалении вызови с ним эндпоинт revoke у Apple.

### Можно ли выпустить сгруппированное приложение раньше приложения с primary App ID?

Да. Группировка — это только общая конфигурация, каждое приложение проверяется и выпускается отдельно. Просто никогда не удаляй primary App ID.

## Что дальше

Если ты ещё не добавил Google, [пост про вход через Google](/blogs/google-sign-in-ios-better-auth) использует тот же серверный эндпоинт. Если у тебя Supabase вместо Better Auth, смотри [вход через Apple с Supabase](/blogs/apple-sign-in-supabase-ios-tutorial). Для туннеля [гайд по Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide) — стабильная альтернатива ngrok.
