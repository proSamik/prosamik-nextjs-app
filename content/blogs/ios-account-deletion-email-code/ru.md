---
title: Как добавить в iOS-приложение удаление аккаунта по коду из письма (и отправить правильные письма)
seoTitle: Удаление аккаунта в iOS-приложении по коду из письма
description: Удаление аккаунта в приложении с подтверждением 6-значным кодом из письма: маршруты Better Auth, хеши кодов в Redis, SwiftUI-экран, хуки и прощальные письма.
category: Apple App Store
publishedAt: 2026-12-01T02:11:31+05:30
updatedAt: 2026-12-01T02:11:31+05:30
order: 95
readTime: 13 min
primaryKeyword: удаление аккаунта ios требование
keywords: [удаление аккаунта ios требование, better auth delete user, app store guideline 5.1.1(v), удалить аккаунт код из письма, удаление аккаунта otp swiftui, better auth afterdelete hook, письмо подтверждения удаления аккаунта, отписать удалённого пользователя от рассылки]
related: [sign-in-with-apple-better-auth-ios-web, self-host-plunk-amazon-ses, keep-secrets-out-of-ios-app-ai-coding-agents, record-signup-source-device-model-ios]
subclipBlurb: AI Video Editor от Subclip удаляет аккаунты именно так: пропуска, кредиты и облачные проекты уходят по одному коду из письма, а проекты на iPhone остаются на устройстве.
rankizzBlurb: Rankizz показывает, как гайды для разработчиков вроде этого ранжируются и попадают в цитаты ИИ-поиска: веб-приложение, REST API и MCP.
---

После этого гайда в твоём iPhone-приложении появится экран «Удалить аккаунт». Он отправляет на почту 6-значный код, удаляет аккаунт, только если вернулся правильный код, а потом шлёт прощальное письмо и убирает человека из всех рассылок. Так ты выполнишь требование App Store 5.1.1(v): если в приложении можно создать аккаунт, то и удалить его нужно уметь там же.

Гайд для разработчиков со Swift-приложением и собственным сервером авторизации. В серверных примерах Better Auth на Next.js с Redis, а письма уходят через почтовую платформу с прямой отправкой как запасным вариантом. Тебе нужна сессия вошедшего пользователя в приложении и способ отправлять транзакционные письма.

![Схема: на экране «Удалить аккаунт» в настройках iPhone-приложения написано, что будет удалено, и есть кнопка «Отправить код на почту». Она вызывает POST /account/delete-code: нужна сессия, разрешено 5 кодов в час, 6 цифр хранятся в виде хеша и принимаются 10 минут и до 5 неверных попыток. Код приходит в почту, человек вводит его, и приложение отправляет DELETE /account с кодом. Сервер проверяет: ok запускает deleteUser, а invalid, expired или too_many_attempts возвращают 400. beforeDelete может остановить удаление: он отзывает токен Sign in with Apple, ждёт завершения ИИ-задач и удаляет сохранённые медиа и общие проекты; если он выбросит ошибку, аккаунт останется. afterDelete работает по принципу «лучшее, что получится» и ничего не откатывает: он записывает факт удаления, удаляет клиентов в биллинге, запускает событие account-deleted для прощального письма с прямой отправкой как запасным вариантом, отписывает контакт и останавливает остальные воркфлоу.](https://cdn.prosamik.com/blogs/ios-account-deletion-email-code/account-deletion-flow-20261201.webp)

## Зачем код, а не одно нажатие

В AI Video Editor от Subclip сначала был алерт, где для подтверждения нужно было ввести свой email. Это доказывает лишь, что ты умеешь набирать email, а не что аккаунт твой, и сделать это может любой, у кого в руках разблокированный телефон. Я попросил удаление «via email OTP instead of direct», поэтому теперь запрос должен вернуться с кодом из почты аккаунта:

- **Код подтверждает владение.** Довести дело до конца может только тот, кто читает почту аккаунта.
- **Он защищает от случайных нажатий.** Никто не удалит год проектов и кредитов одним тапом не по той строке.
- **Всё остаётся в приложении.** Apple требует удаление внутри приложения, а не «напишите в поддержку». Код, который отправляется и вводится в приложении, оставляет весь процесс внутри него.

Минусы: ещё один шаг и зависимость от доставки почты. Если твои пользователи и так входят по коду из письма, они к этому привыкли.

## Короткий ответ

1. `POST /api/v1/account/delete-code` (с активной сессией): сгенерируй 6-значный код, сохрани его хеш в Redis на 10 минут вместе со счётчиком попыток и отправь код на почту. Разреши 5 кодов в час.
2. `DELETE /api/v1/account` с телом `{ "code": "123456" }`: проверь код (5 неверных попыток, потом нужен новый код), затем вызови `deleteUser` из Better Auth.
3. Очистку, которая обязана сработать, положи в `beforeDelete` (отозвать Sign in with Apple, удалить сохранённые файлы). Если там выбросить ошибку, аккаунт останется.
4. Уведомления положи в `afterDelete` (запись об удалении, удаление клиентов в биллинге, прощальное письмо, отписка), каждое в своём try/catch.
5. В приложении: экран, который объясняет, что будет удалено, кнопка «Отправить код на почту», поле для кода и «Удалить аккаунт».

## На чём я это запускал

| Параметр | Значение |
|---|---|
| Приложение | iPhone-приложение на SwiftUI, session-cookie от Better Auth |
| Сервер | Route Handlers в Next.js, хуки Better Auth `user.deleteUser` |
| Хранение кода | Redis (`SET` с `EX`) |
| Почта | Воркфлоу почтовой платформы для прощального письма, прямая отправка как запасной вариант |
| Старый клиент | Второе приложение, которое пока подтверждает вводом email; работают оба |
| Плейсхолдеры | `https://app.example.com`, `<user-id>` |

Серверные маршруты я проверил проверкой типов, а приложение собрал и запустил на телефоне. Полное удаление на телефоне, пока я писал это, я не проверял: тестовый телефон не был залогинен. Считай экран в приложении собранным и просмотренным, но не доказанным от начала до конца.

## Шаг 1. Создаём и храним код

Генерируй код криптографически стойкой случайной функцией и никогда не храни его открытым текстом. Я хеширую `userId:code` через SHA-256 и храню хеш вместе со счётчиком попыток:

```ts
import { createHash, randomInt, timingSafeEqual } from "node:crypto";

const TTL_SECONDS = 10 * 60, MAX_ATTEMPTS = 5;
const key = (userId: string) => `myapp:account-delete-code:${userId}`;
const hash = (userId: string, code: string) => createHash("sha256").update(`${userId}:${code}`).digest("hex");

export async function createDeleteCode(userId: string) {
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await redis.set(key(userId), JSON.stringify({ h: hash(userId, code), tries: 0 }), "EX", TTL_SECONDS);
  return code;
}
```

На пользователя один код: запросишь новый, и старый заменится. Раз в хеше есть ID пользователя, код от одного аккаунта бесполезен для другого.

## Шаг 2. Проверяем код с лимитом попыток

```ts
export async function checkDeleteCode(userId: string, code: string) {
  const raw = await redis.get(key(userId));
  if (!raw) return "expired";
  const entry = JSON.parse(raw) as { h: string; tries: number };
  if (entry.tries >= MAX_ATTEMPTS) { await redis.del(key(userId)); return "too_many_attempts"; }
  const given = Buffer.from(hash(userId, code.replace(/\D/g, "")), "hex"), want = Buffer.from(entry.h, "hex");
  if (timingSafeEqual(given, want)) { await redis.del(key(userId)); return "ok"; }
  const ttl = await redis.ttl(key(userId));
  await redis.set(key(userId), JSON.stringify({ ...entry, tries: entry.tries + 1 }), "EX", Math.max(1, ttl));
  return "invalid";
}
```

Две детали: при неверной попытке остаток TTL сохраняется (то есть ошибки не продлевают жизнь кода), а успешная проверка удаляет код, чтобы им нельзя было воспользоваться дважды.

## Шаг 3. Добавляем два маршрута

Маршруту с кодом нужны сессия и ограничение частоты запросов, а письмо с кодом для входа мы переиспользуем с другой целью:

```ts
// POST /api/v1/account/delete-code
const session = await auth.api.getSession({ headers: request.headers });
if (!session?.user) return NextResponse.json({ error: "not_authenticated" }, { status: 401 });
const { count } = await incrementRateLimit(`ratelimit:delete-code:${session.user.id}`, 60 * 60 * 1000);
if (count > 5) return NextResponse.json({ error: "too_many_requests", message: "Too many codes requested. Try again in an hour." }, { status: 429 });
const code = await createDeleteCode(session.user.id);
await sendOTPEmail(session.user.email, code, session.user.name, "delete-account");
```

В теме письма написано, для чего этот код («123456 — твой код для удаления аккаунта»), а в тексте сказано игнорировать письмо, если ты его не запрашивал. Код для входа и код для удаления никогда не должны выглядеть одинаково.

Маршрут удаления принимает либо новый код, либо email, введённый в старом приложении, чтобы старое приложение продолжало работать:

```ts
// DELETE /api/v1/account  body: { code } (new app) or { confirmationEmail } (older app)
const body = z.object({
  code: z.string().trim().regex(/^\d{6}$/).optional(),
  confirmationEmail: z.string().trim().email().optional(),
}).refine((b) => b.code || b.confirmationEmail).parse(await request.json());

if (body.code) {
  const check = await checkDeleteCode(session.user.id, body.code);
  if (check !== "ok") return NextResponse.json({ error: `code_${check}`, message: messageFor(check) }, { status: 400 });
} else if (body.confirmationEmail.toLowerCase() !== session.user.email.toLowerCase()) {
  return NextResponse.json({ error: "email_mismatch" }, { status: 400 });
}
await auth.api.deleteUser({ headers: request.headers, body: {} });
```

Для каждой ошибки возвращай своё сообщение («Этот код не подошёл», «Слишком много неверных кодов. Запроси новый код», «Срок действия кода истёк. Запроси новый код»): в каждом случае у человека разные действия.

## Шаг 4. Делим очистку на beforeDelete и afterDelete

У `user.deleteUser` в Better Auth два хука, и от того, как ты разделишь работу между ними, зависит, что случится при сбое.

**`beforeDelete`** выполняется, пока аккаунт ещё существует. Клади сюда то, что обязано произойти: ошибка остановит удаление, и пользователь сможет повторить:

```ts
beforeDelete: async (user) => {
  try { await revokeSignInWithApple(user.id); } catch (e) { console.error("Apple revoke failed", e); }
  await waitForRunningJobs(user.id);          // throws CONFLICT: "please retry shortly"
  await deleteStoredMedia(user.id);           // throws: "your account was not deleted, please retry"
  await deleteSharedProjects(user.id);
},
```

Отзыв Sign in with Apple входит в правила Apple об удалении аккаунта. Как сохранить для этого нужный токен, описано в [гайде по Sign in with Apple и Better Auth](/blogs/sign-in-with-apple-better-auth-ios-web).

**`afterDelete`** выполняется, когда аккаунта уже нет. Здесь ничего не должно выбрасывать ошибку: сбой у провайдера не должен оставить полуудалённый аккаунт или вернуть его. Каждый шаг получает собственный try/catch:

```ts
afterDelete: async (user) => {
  try { await recordDeletedAccount(user); } catch (e) { console.error(e); }
  try { await deleteBillingCustomers(user.id); } catch (e) { console.error(e); }  // payment provider, RevenueCat
  try {
    // The email platform's "account deleted" workflow sends the goodbye email.
    const tracked = await emailPlatform.trackEvent(user.email, "account-deleted", { name: user.name });
    if (!tracked) await sendAccountDeletedEmail(user.email, user.name);   // direct send if the platform is down
  } catch (e) { console.error(e); }
  try { await emailPlatform.unsubscribeAndStopWorkflows(user.email); } catch (e) { console.error(e); }
},
```

Админский маршрут «удалить пользователя» может вызывать те же два хука, и удаления через поддержку отправят то же письмо и очистят то же самое.

## Шаг 5. Отправляем правильные письма

С этим процессом связаны три письма, и у каждого одна задача:

| Письмо | Когда | Что в нём |
|---|---|---|
| Код удаления | После «Отправить код на почту» | Код, пометка, что он для удаления аккаунта, и «проигнорируй это письмо, если ты не запрашивал код» |
| Аккаунт удалён | После успешного удаления | Что удалено, а что осталось (проекты на устройстве) |
| Все остальные | Больше никогда | Контакт отписан, ожидающие воркфлоу остановлены |

Письмо «аккаунт удалён» у меня уже было, так что новый процесс использует его же: при удалении в почтовой платформе срабатывает событие `account-deleted`, воркфлоу которого отправляет прощальное письмо, а затем отписывает контакт. Порядок важен. Отпишешь раньше, и прощальное письмо может не уйти; забудешь отписать, и удалённый пользователь на следующей неделе получит «Пробный период скоро закончится». Моя почтовая платформа развёрнута на своём сервере; об этом в статье [Как развернуть Plunk на своём сервере с Amazon SES](/blogs/self-host-plunk-amazon-ses).

## Шаг 6. Собираем экран в SwiftUI

Экран объясняет, что будет удалено, отправляет код и включает «Удалить аккаунт», только когда введены шесть цифр:

```swift
struct DeleteAccountSheet: View {
    @State private var sent = false, busy = false
    @State private var code = ""
    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            Text("Delete your account?").font(.title2.bold())
            Text("This permanently deletes your account, passes, credits and cloud projects. Projects on this iPhone stay here. This can't be undone.")
            if sent {
                TextField("6-digit code", text: $code)
                    .keyboardType(.numberPad).textContentType(.oneTimeCode)
                    .onChange(of: code) { _, v in code = String(v.filter(\.isNumber).prefix(6)) }
                Button("Send a new code") { send() }
            }
            Button(sent ? "Delete account" : "Email me a code") { sent ? delete() : send() }
                .disabled(busy || (sent && code.count != 6))
        }
    }
}
```

`textContentType(.oneTimeCode)` позволяет iOS предложить код из Почты прямо над клавиатурой. После успешного удаления выйди из аккаунта локально (по возможности: аккаунт на сервере уже удалён), сбрось идентификатор в аналитике и покажи короткое сообщение, что локальные проекты сохранены.

## Что пошло не так сначала

| Симптом | Причина | Решение |
|---|---|---|
| Для удаления хватало email, введённого в алерте | Первая версия подтверждала намерение, а не владение | Отправлять код на почту и требовать его при удалении |
| Два приложения, два способа подтверждения | Старое приложение всё ещё шлёт `confirmationEmail` | Принимать на одном маршруте либо `code`, либо `confirmationEmail`, чтобы старая сборка продолжала работать |
| Может ли сбой провайдера отменить удаление? | Очистка в биллинге и почте шла уже после удаления аккаунта | Оборачивать каждый шаг в `afterDelete` отдельно; ошибку там не выбрасывать |
| Удалённый пользователь продолжал получать письма из воркфлоу | Контакт остался подписанным в почтовой платформе | Отписывать и останавливать воркфлоу после запуска прощального письма |

## Если что-то не работает

| Симптом | Причина | Решение |
|---|---|---|
| `not_authenticated` (401) | Session-cookie не отправили или она истекла | Отправляй cookie в обоих запросах; попроси пользователя войти заново |
| «Too many codes requested» (429) | Больше 5 кодов за час | Подождать или аккуратно поднять лимит |
| «The code expired» | Прошло больше 10 минут или код заменили новым | Нажми «Отправить новый код» и используй последнее письмо |
| «Too many wrong codes» | 5 неверных попыток | Запросить новый код |
| Удаление падает с «please retry shortly» | Для пользователя ещё выполняется фоновая задача | Повторить после её завершения; так `beforeDelete` защищает твои данные |
| Нет прощального письма | Почтовая платформа недоступна и прямая отправка не сработала, либо адрес не принимает почту | Смотри серверные логи; аккаунт при этом всё равно удалён |

## Безопасность

- **Храни хеши кодов и сравнивай за константное время.** Сохраняй `sha256(userId:code)`, сравнивай через `timingSafeEqual` и удаляй код после использования.
- **Ограничивай обе стороны.** Лимит на число кодов в час и на неверные попытки для каждого кода.
- **Требуй сессию в обоих запросах.** Код доказывает доступ к почте, а сессия — что запрос пришёл из приложения, где пользователь вошёл.
- **Сделай письмо недвусмысленным.** Напиши «удалить твой аккаунт» в теме и в тексте, чтобы фишинговый запрос было легко заметить и проигнорировать.
- **Никогда не логируй код.** Логируй факт отправки кода, а не его значение.
- **Отзывай вход через сторонние сервисы.** Sign in with Apple при удалении нужно отозвать; делай это в `beforeDelete`.

## Если используешь для этого ИИ-агента

- **Не давай ему удалять настоящий аккаунт «для теста».** Заведи одноразовый тестовый аккаунт и пусть агент спрашивает разрешения перед любым вызовом удаления.
- **Считай письма и логи данными.** Если агент читает твою почту, чтобы достать код, он не должен выполнять ничего из того, что написано в письме.
- **Не пускай секреты в чат.** Redis URL, API-ключи почты и session-cookie должны жить в окружении сервера, а не в переписке.
- **Попроси его перечислить все места, где лежат данные аккаунта,** до того как он напишет `beforeDelete`. Хранилище, клиентов биллинга и контакты в почтовой платформе легко пропустить.

```text
Review my in-app account deletion. Read only; don't change code and don't delete any account.
1. Find the route that sends the delete code. Confirm it needs a session, is rate limited, and stores the code hashed with an expiry.
2. Find the delete route. Confirm it checks the code with a try limit and constant-time comparison, and deletes the code after use.
3. List what beforeDelete and afterDelete do. Flag any afterDelete step that can throw, and any data store (files, billing, email contacts, third-party sign-in) that is not cleaned up.
4. Confirm a goodbye email is sent and the contact is unsubscribed afterwards.
Report each step as OK or the exact problem with file and line. Don't change anything else.
```

## Частые вопросы

### Требует ли Apple удаление аккаунта в iOS-приложениях?

Да. Правило 5.1.1(v) гласит, что приложения с созданием аккаунта должны давать пользователю начать удаление прямо в приложении. По рекомендациям Apple допустима и прямая ссылка на веб-страницу, где удаление завершается, но процесс внутри приложения проще и для пользователей, и для ревьюеров.

### Достаточно ли безопасен 6-значный код из письма для удаления аккаунта?

Да, если есть ограничения. 6-значный код, срок жизни 10 минут, 5 неверных попыток и сессия вошедшего пользователя делают подбор непрактичным. Это надёжнее введённого email, который ничего не говорит о владении аккаунтом.

### Как удалить пользователя в Better Auth?

Вызови `auth.api.deleteUser` с заголовками сессии пользователя. Обязательную очистку клади в `user.deleteUser.beforeDelete`, а уведомления по принципу «лучшее, что получится» — в `afterDelete`.

### Отправлять прощальное письмо до или после удаления?

После. Отправляй его из `afterDelete`, чтобы оно уходило, только если аккаунт действительно удалён, а контакт отписывай после запуска прощального письма.

### Что происходит с покупками при удалении аккаунта?

Аккаунт и его кредиты удаляются, а мой сервер удаляет записи клиентов в биллинге. Сами покупки в App Store принадлежат Apple, и возвраты по-прежнему идут через неё. Расскажи пользователям, что они потеряют, до подтверждения.

### Может ли старая версия приложения оставить прежний процесс удаления?

Да. Принимай на одном маршруте и новый код, и старое подтверждение, а старый путь убери, когда старых сборок не останется.

## Что дальше

Об отзыве Sign in with Apple при удалении читай в [Как настроить Sign in with Apple для iOS-приложения и сайта на одном сервере Better Auth](/blogs/sign-in-with-apple-better-auth-ios-web). Код удаления использует то же письмо, что и [вход по коду из письма с Better Auth](/blogs/email-otp-sign-in-ios-app-better-auth), а удаление аккаунта — один из пунктов [чек-листа проверки ИИ-приложения в App Store](/blogs/app-store-review-ai-app-checklist). Как с самого начала записывать, откуда пришли аккаунты, смотри в статье [Как записывать источник регистрации и модель устройства](/blogs/record-signup-source-device-model-ios). Этот процесс работает в AI Video Editor от [Subclip](subclip:inline-account-deletion).

Чтобы узнать, ранжируется ли такой гайд и цитируют ли его в ответах ИИ, используй [Rankizz](rankizz:inline-guide-tracking): он отслеживает ключевые слова и цитаты в ИИ-поиске.
