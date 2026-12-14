---
title: Как отправлять push-уведомления на iOS с сервера Next.js через APNs (схема в Postgres, HTTP/2-отправщик на Node и код на Swift)
seoTitle: Как отправлять push-уведомления iOS из Next.js через APNs
description: Делаем APNs-пуши для iPhone-приложения на сервере Next.js: device-токены в Postgres, HTTP/2-отправщик на Node с ключом .p8 и сторона Swift, с кодом.
category: Apple App Store
publishedAt: 2026-12-14T21:30:00+05:30
updatedAt: 2026-12-14T21:30:00+05:30
order: 180
readTime: 16 min
primaryKeyword: apns push notifications nextjs
keywords: [apns node.js http2, apns p8 key jwt, отправить push-уведомление с сервера на iphone, push-уведомления ios swift туториал, apns схема базы данных device token, nextjs push-уведомления ios, apns sandbox vs production, baddevicetoken apns, aps-environment entitlement, apns-collapse-id]
related: [sign-in-with-apple-better-auth-ios-web, xcodegen-ai-coding-agent-project-yml, test-iphone-app-from-mac-debug-api-devicectl, launch-ios-app-app-store-connect-api-agent]
subclipBlurb: iPhone-приложения Subclip работают ровно на этой схеме: когда облачный экспорт готов, ты получаешь "Твой экспорт готов", даже если приложение закрыто.
rankizzBlurb: Rankizz показывает, попадают ли твои гайды по iOS и бэкенду в топ Google и цитируют ли их ИИ-поиски. Есть веб-приложение, REST API и MCP-сервер.
---

Push-уведомление держится на трёх небольших системах, которые должны договориться между собой. Сервер хранит список device-токенов, подписывает короткоживущий токен ключом Apple и общается с Apple по HTTP/2. Apple доставляет уведомление на телефон. Приложение просит разрешение, отправляет свой токен на твой сервер и открывает нужный экран, когда по уведомлению тапают. После этого гайда у тебя будут все три части: таблица устройств в Postgres, роут в Next.js, через который регистрируется приложение, отправщик на Node для Apple Push Notification service (APNs) без сторонних push-сервисов посередине и код на Swift для iPhone.

На этой схеме работает уведомление "Твой экспорт готов" в двух iPhone-приложениях Subclip. Экспорт видео идёт в облаке минуту-другую, люди выходят из приложения, а когда экспорт заканчивается, сервер шлёт пуш на телефон, и тап открывает готовое видео. На этом примере я всё и строю: **долгая фоновая задача, которая сообщает владельцу, что она закончилась**. Тот же паттерн подходит для отправленного заказа, готового отчёта или нового сообщения. ID, имена бандлов и домены ниже условные.

![Схема: iPhone-приложение просит разрешение и отправляет device token на сервер Next.js (1), который делает upsert в таблицу push_devices в Postgres (2). Когда воркер заканчивает экспорт, отчёт или заказ, он вызывает вебхук на сервере (3). Сервер один раз застолбляет задачу, берёт список устройств владельца и отправляет HTTP/2 POST, подписанный JWT из ключа .p8, в Apple APNs (4), а тот доставляет на телефон баннер "Твой экспорт готов"; тап открывает задачу (5).](https://cdn.prosamik.com/blogs/apns-push-notifications-nextjs-ios-swift/apns-architecture-diagram-20261214.webp)

## Короткий ответ

1. В аккаунте Apple Developer создай **auth key** для APNs (`.p8`), включи capability **Push Notifications** для app ID и сохрани key ID и team ID.
2. Добавь таблицу `push_devices` (токен, пользователь, bundle ID, `sandbox` или `production`, время отключения) с уникальным индексом по токену.
3. Добавь роут `POST /api/push-devices` с авторизацией, который делает upsert токена для залогиненного пользователя, и `DELETE` для выхода из аккаунта.
4. На сервере подписывай ES256 JWT ключом `.p8` (кэшируй примерно на 50 минут) и отправляй payload через `POST` по **HTTP/2** на `api.push.apple.com/3/device/<token>` (или `api.sandbox.push.apple.com` для девелоперских сборок), с `apns-topic`, равным bundle ID.
5. Когда задача закончилась, один раз застолби её в базе (`notified_at IS NULL`) и только потом отправляй на устройства владельца. Отключай токены, на которые Apple отвечает `410` или `BadDeviceToken`.
6. В приложении: проси разрешение, когда это уместно, вызывай `registerForRemoteNotifications()`, отправляй токен в hex и обрабатывай тап в `UNUserNotificationCenterDelegate`.

## Архитектура

Сервер стоит посередине и принимает все решения: какие токены существуют, кому они принадлежат, какой хост использует каждый из них и было ли уже уведомление о задаче. Приложение только сообщает свой токен и реагирует на тап. Apple только доставляет.

Всё держится на трёх правилах:

- **Источник правды: сервер.** Таблица устройств, какой пользователь владеет каким токеном и было ли уже уведомление о задаче, всё это живёт в твоей базе. Приложение только сообщает свой токен.
- **Одна задача, одно уведомление.** Вебхуки повторяются, воркеры перезапускаются. Один условный update (`notified_at IS NULL`) решает, кто отправляет.
- **Мёртвые токены отключаются, а не ретраятся.** Apple сама говорит, когда токена больше нет. Слушай её, иначе отправки постепенно превратятся в ошибки.

## На чём я это запускал

| Что | Значение |
| --- | --- |
| Сервер | Next.js 16 с App Router на Node 24, деплой как Docker-образ |
| Рантайм | Роуты на Node-рантайме (`node:http2`, `node:crypto`); Edge-рантаймы не умеют отправлять в APNs |
| База данных | Postgres с Drizzle ORM (чистый SQL тоже покажу) |
| Авторизация | Сессии Better Auth; подойдёт любая система сессий, которая даёт ID пользователя |
| Приложения | Два SwiftUI-приложения на iOS 18 и новее, собранные через XcodeGen, с одним общим ключом APNs |
| Push-сервис | Никакого. APNs единственный внешний сервис, без Firebase |

## Шаг 1: создай ключ APNs и включи capability

В [Certificates, Identifiers & Profiles](https://developer.apple.com/account/resources/authkeys/list):

1. **Keys > +**, отметь **Apple Push Notifications service (APNs)**. Выбери окружение (проще всего **Sandbox & Production**) и ключ уровня команды (**team-scoped**), чтобы один ключ обслуживал все приложения команды.
2. Скачай файл `.p8`. Скачать его можно **только один раз**, так что храни как пароль. Запиши **Key ID** (10 символов) и свой **Team ID**.
3. **Identifiers > твой app ID**, отметь **Push Notifications**. Когда добавляешь capability, существующие provisioning-профили становятся недействительными. Перегенерируй их (Xcode с автоматической подписью делает это для девелоперских сборок, а профили App Store нужно скачать заново или получить через API).

Приложению ещё нужен entitlement `aps-environment`. С XcodeGen:

```yaml
# project.yml
targets:
  MyApp:
    entitlements:
      path: MyApp/MyApp.entitlements
      properties:
        aps-environment: $(APS_ENVIRONMENT)
    settings:
      configs:
        Debug:
          APS_ENVIRONMENT: development
        Release:
          APS_ENVIRONMENT: production
```

Сборки с девелоперской подписью получают токены для **sandbox**-хоста APNs. Сборки из TestFlight и App Store получают **production**-токены. Токен работает только на том хосте, для которого создан: sandbox-токен, отправленный в production, вернёт `400 BadDeviceToken`. Это самый частый баг в духе "у меня пуши приходят, а у тестеров нет", поэтому приложение передаёт своё окружение вместе с токеном (шаг 6).

![Схема: девелоперская сборка, установленная из Xcode или через devicectl, имеет aps-environment development и получает токен A; сборка из TestFlight или App Store не содержит встроенного профиля, имеет aps-environment production и получает токен B. Обе строки попадают в push_devices вместе со своим окружением. Сервер отправляет токен A на api.sandbox.push.apple.com, а токен B на api.push.apple.com. Если отправить токен не на тот хост, Apple ответит 400 BadDeviceToken.](https://cdn.prosamik.com/blogs/apns-push-notifications-nextjs-ios-swift/apns-environment-diagram-20261214.webp)

Положи ключ в окружение сервера в base64, тогда он переживёт `.env`-файлы и панели, которые не любят переносы строк:

```bash
base64 -i AuthKey_ABCDE12345.p8 | tr -d '\n'
```

```dotenv
# .env (реальные значения задай в настройках секретов своего хостинга)
APNS_KEY_ID=ABCDE12345
APNS_TEAM_ID=TEAMID1234
APNS_KEY_P8_BASE64=<base64 of the whole .p8 file>
APNS_BUNDLE_IDS=com.example.myapp,com.example.otherapp
```

`APNS_BUNDLE_IDS` работает как allow list: роут регистрации отклоняет любой bundle ID не из списка, так что никто не заставит твой сервер слать пуши в чужое приложение.

## Шаг 2: схема базы данных

Одна таблица для устройств и две колонки в таблице задач.

```sql
-- migrations/0001_push_devices.sql
CREATE TABLE push_devices (
  id            text PRIMARY KEY,
  user_id       text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  token         text NOT NULL,
  bundle_id     text NOT NULL,
  environment   text NOT NULL CHECK (environment IN ('sandbox', 'production')),
  platform      text NOT NULL DEFAULT 'ios',
  app_version   text,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  last_seen_at  timestamptz NOT NULL DEFAULT now(),
  disabled_at   timestamptz
);
CREATE UNIQUE INDEX push_devices_token_unique ON push_devices (token);
CREATE INDEX push_devices_user_idx ON push_devices (user_id);

-- Задача, которая вызывает уведомление:
ALTER TABLE jobs ADD COLUMN client_bundle_id text;          -- какое приложение её запустило
ALTER TABLE jobs ADD COLUMN notified_at timestamptz;        -- ставится один раз, когда пуш застолблён
```

Зачем нужна каждая колонка:

- **Уникален `token`, а не `(user_id, token)`.** У телефона один токен на приложение. Если кто-то вышел из аккаунта, а на том же телефоне вошёл другой человек, строка должна **переехать** в новый аккаунт, а не уведомлять обоих.
- **`environment`** выбирает хост APNs для каждого устройства. Пока тестируешь, sandbox и production в одной таблице это нормально.
- **`bundle_id`** идёт в заголовок `apns-topic` и позволяет двум приложениям делить таблицу и ключ.
- **`disabled_at` вместо удаления** сохраняет след того, почему устройство перестало получать пуши, и чисто включает его обратно, когда приложение снова регистрирует тот же токен.
- **`ON DELETE CASCADE`** удаляет устройства вместе с аккаунтом, а при удалении аккаунта тебе именно это и нужно.
- **`jobs.client_bundle_id`** шлёт пуш в то приложение, которое запустило задачу, а не во все приложения, что стоят у человека.

Таблица устройств на Drizzle:

```ts
// db/schema.ts
export const pushDevices = pgTable("push_devices", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  token: text("token").notNull(),
  bundleId: text("bundle_id").notNull(),
  environment: text("environment").notNull(), // sandbox | production
  platform: text("platform").notNull().default("ios"),
  appVersion: text("app_version"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).defaultNow().notNull(),
  disabledAt: timestamp("disabled_at", { withTimezone: true }),
}, (t) => [
  uniqueIndex("push_devices_token_unique").on(t.token),
  index("push_devices_user_idx").on(t.userId),
  check("push_devices_environment_check", sql`${t.environment} IN ('sandbox', 'production')`),
]);
```

## Шаг 3: роут регистрации

Приложение вызывает его с обычной сессией пользователя (cookie или bearer-токен). Проверяй всё: токен в hex, bundle ID из твоего списка, окружение одно из двух значений.

```ts
// app/api/push-devices/route.ts
import { z } from "zod";
import { registerPushDevice, unregisterPushDevice } from "@/lib/push/devices";
import { apnsBundleIds, DEVICE_TOKEN_RE } from "@/lib/push/apns";
import { getSession } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const token = z.string().trim().toLowerCase().regex(DEVICE_TOKEN_RE);
const registerSchema = z.object({
  token,
  bundleId: z.string().trim().min(3).max(200),
  environment: z.enum(["sandbox", "production"]),
  appVersion: z.string().trim().max(40).nullish(),
});

export async function POST(request: Request) {
  const session = await getSession(request.headers);
  if (!session) return Response.json({ error: "not_authenticated" }, { status: 401 });
  const parsed = registerSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "invalid_request" }, { status: 400 });
  if (!apnsBundleIds().includes(parsed.data.bundleId)) {
    return Response.json({ error: "unknown_bundle_id" }, { status: 400 });
  }
  await registerPushDevice({ userId: session.user.id, ...parsed.data });
  return Response.json({ ok: true });
}

export async function DELETE(request: Request) {
  const session = await getSession(request.headers);
  if (!session) return Response.json({ error: "not_authenticated" }, { status: 401 });
  const parsed = z.object({ token }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "invalid_request" }, { status: 400 });
  await unregisterPushDevice(session.user.id, parsed.data.token);
  return Response.json({ ok: true });
}
```

Upsert переносит токен к тому, кто зарегистрировал его последним, и снова включает его:

```ts
// lib/push/devices.ts
import "server-only";
import { randomUUID } from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";
import { db, pushDevices } from "@/db";

export async function registerPushDevice(input: {
  userId: string; token: string; bundleId: string;
  environment: "sandbox" | "production"; appVersion?: string | null;
}) {
  const at = new Date();
  await db.insert(pushDevices)
    .values({ id: randomUUID(), ...input, appVersion: input.appVersion ?? null,
              createdAt: at, updatedAt: at, lastSeenAt: at })
    .onConflictDoUpdate({
      target: pushDevices.token,
      set: { userId: input.userId, bundleId: input.bundleId, environment: input.environment,
             appVersion: input.appVersion ?? null, updatedAt: at, lastSeenAt: at, disabledAt: null },
    });
}

export async function unregisterPushDevice(userId: string, token: string) {
  // Удалить токен может только его владелец.
  await db.delete(pushDevices).where(and(eq(pushDevices.userId, userId), eq(pushDevices.token, token)));
}

export async function listEnabledDevices(userId: string, bundleId?: string | null) {
  return db.select({ token: pushDevices.token, bundleId: pushDevices.bundleId, environment: pushDevices.environment })
    .from(pushDevices)
    .where(and(eq(pushDevices.userId, userId), isNull(pushDevices.disabledAt),
               bundleId ? eq(pushDevices.bundleId, bundleId) : undefined));
}

export async function disableDevice(token: string) {
  const at = new Date();
  await db.update(pushDevices).set({ disabledAt: at, updatedAt: at }).where(eq(pushDevices.token, token));
}
```

## Шаг 4: отправщик APNs на Node

APNs говорит **только по HTTP/2**. Встроенный `fetch` в Node использует HTTP/1.1, так что бери `node:http2`. Provider token это JWT с подписью ES256: заголовок `{ alg, kid }`, claims `{ iss: teamId, iat }`. Apple принимает токен до часа и отказывает, если подписываешь новые слишком часто (`429 TooManyProviderTokenUpdates`, если обновляешь чаще, чем примерно раз в 20 минут), поэтому кэшируй его на 50 минут.

```ts
// lib/push/apns.ts
import { createPrivateKey, createSign, type KeyObject } from "node:crypto";
import http2 from "node:http2";

export type ApnsEnvironment = "sandbox" | "production";
export type ApnsDevice = { token: string; bundleId: string; environment: ApnsEnvironment };

export const DEVICE_TOKEN_RE = /^[0-9a-f]{64,200}$/;
const HOSTS = { production: "https://api.push.apple.com", sandbox: "https://api.sandbox.push.apple.com" };
const JWT_TTL_MS = 50 * 60 * 1000;

export function apnsBundleIds() {
  return (process.env.APNS_BUNDLE_IDS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
}

function readConfig() {
  const { APNS_KEY_ID: keyId, APNS_TEAM_ID: teamId, APNS_KEY_P8_BASE64: b64 } = process.env;
  if (!keyId || !teamId || !b64) return null;          // пуши выключены, это не ошибка
  return { keyId, teamId, key: createPrivateKey(Buffer.from(b64, "base64").toString("utf8")) };
}

const b64url = (v: Buffer | string) => Buffer.from(v).toString("base64url");

function signJwt(c: { keyId: string; teamId: string; key: KeyObject }) {
  const input = `${b64url(JSON.stringify({ alg: "ES256", kid: c.keyId }))}.${b64url(
    JSON.stringify({ iss: c.teamId, iat: Math.floor(Date.now() / 1000) }))}`;
  // JOSE нужна "сырая" подпись r||s, а не DER: ieee-p1363.
  const sig = createSign("SHA256").update(input).sign({ key: c.key, dsaEncoding: "ieee-p1363" });
  return `${input}.${b64url(sig)}`;
}

let jwt: { token: string; at: number } | null = null;
function providerToken(c: NonNullable<ReturnType<typeof readConfig>>, fresh = false) {
  if (!fresh && jwt && Date.now() - jwt.at < JWT_TTL_MS) return jwt.token;
  jwt = { token: signJwt(c), at: Date.now() };
  return jwt.token;
}

// Одно HTTP/2-соединение на хост, переиспользуется. unref(), чтобы оно не держало процесс живым,
// и таймаут простоя сокета вместо JS-таймера.
const sessions = new Map<string, http2.ClientHttp2Session>();
function session(origin: string) {
  const s = sessions.get(origin);
  if (s && !s.closed && !s.destroyed) return s;
  const next = http2.connect(origin);
  const drop = () => sessions.get(origin) === next && sessions.delete(origin);
  next.on("error", drop).on("goaway", drop).on("close", drop);
  next.setTimeout(5 * 60 * 1000, () => next.close());
  next.unref();
  sessions.set(origin, next);
  return next;
}

function post(origin: string, path: string, headers: Record<string, string>, body: string) {
  return new Promise<{ status: number; reason: string | null }>((resolve, reject) => {
    const stream = session(origin).request({ ":method": "POST", ":path": path, ...headers });
    stream.setTimeout(10_000, () => stream.close(http2.constants.NGHTTP2_CANCEL));
    let status = 0;
    let text = "";
    stream.on("response", (h) => { status = Number(h[":status"] ?? 0); });
    stream.on("data", (chunk) => { text += chunk; });
    stream.on("error", reject);
    stream.on("close", () => {
      if (!status) return reject(new Error("APNs closed without a response"));
      let reason: string | null = null;
      try { reason = text ? JSON.parse(text).reason ?? null : null; } catch { reason = text.slice(0, 200); }
      resolve({ status, reason });
    });
    stream.end(body);
  });
}

/** Что делать с устройством после ответа Apple. */
export function classify(status: number, reason: string | null) {
  if (status === 200) return "ok";
  if (status === 410) return "disable";                                   // Unregistered: приложение удалено
  if (status === 400 && (reason === "BadDeviceToken" || reason === "DeviceTokenNotForTopic")) return "disable";
  if (status === 403 && (reason === "ExpiredProviderToken" || reason === "InvalidProviderToken")) return "auth";
  return "error";                                                          // 429, 5xx, сеть: повторить позже
}

export async function sendPush(device: ApnsDevice, payload: object, collapseId?: string) {
  const config = readConfig();
  if (!config) return { outcome: "skipped" as const };
  const send = (fresh: boolean) => post(HOSTS[device.environment], `/3/device/${device.token}`, {
    authorization: `bearer ${providerToken(config, fresh)}`,
    "apns-topic": device.bundleId,
    "apns-push-type": "alert",
    "apns-priority": "10",
    ...(collapseId ? { "apns-collapse-id": collapseId.slice(0, 64) } : {}),
    "content-type": "application/json",
  }, JSON.stringify(payload));

  let res = await send(false);
  if (classify(res.status, res.reason) === "auth") res = await send(true);   // протухший JWT: подписать ещё раз
  return { ...res, outcome: classify(res.status, res.reason) };
}
```

Где тут можно споткнуться:

- **`dsaEncoding: "ieee-p1363"`.** По умолчанию Node выдаёт ECDSA-подпись в DER. JWT нужна "сырая" 64-байтная `r||s`. С DER Apple отвечает `403 InvalidProviderToken`, и больше ничто не подскажет почему.
- **`apns-topic` это bundle ID** приложения, которому принадлежит токен. Поэтому таблица его и хранит.
- **`apns-push-type: alert`** обязателен для видимых уведомлений в актуальных iOS. Для тихих пушей используй `background` (и приоритет `5`).
- **`apns-collapse-id`** (не больше 64 байт) делает так, что второй пуш по той же задаче заменяет первый на экране блокировки, а не ложится сверху.
- **Лимит payload 4 КБ.** Шли ID, а не данные; остальное приложение подтянет само.

## Шаг 5: уведомляй ровно один раз, когда задача закончилась

![Схема: когда задача становится ready или failed (из вебхука, крона или отмены), сервер пытается застолбить её через UPDATE jobs SET notified_at = now() WHERE notified_at IS NULL. Если строка не вернулась, он останавливается: кто-то другой уже отправил. Если строка вернулась, он берёт включённые устройства владельца для приложения, которое запустило задачу, и для каждого устройства отправляет POST на /3/device/<token> на хост окружения этого токена, с apns-collapse-id, равным id задачи. Apple отвечает 200 (доставлено), 410, BadDeviceToken или DeviceTokenNotForTopic (заполни disabled_at), 403 ExpiredProviderToken или InvalidProviderToken (подпиши новый JWT и повтори один раз) или 429, 5xx и сетевыми ошибками (залогируй и никогда не роняй вебхук).](https://cdn.prosamik.com/blogs/apns-push-notifications-nextjs-ios-swift/apns-send-once-diagram-20261214.webp)

Payload несёт алерт и твои собственные ключи рядом с `aps`:

```ts
// lib/push/job-notifier.ts
import { sendPush, type ApnsDevice } from "./apns";
import { listEnabledDevices, disableDevice } from "./devices";

export function jobPayload(job: { id: string; name: string | null }, state: "ready" | "failed") {
  const name = job.name?.replace(/\s+/g, " ").trim().slice(0, 60) || null;
  return {
    aps: {
      alert: state === "ready"
        ? { title: "Your export is ready", body: `${name ?? "Your video"} is ready. Tap to watch and save it.` }
        : { title: "Export failed", body: `${name ?? "Your video"} couldn't be exported. Tap for details.` },
      sound: "default",
      "thread-id": "exports",            // группирует их в Центре уведомлений
    },
    jobId: job.id,
    state,
  };
}

export async function notifyJobOwner(job: { id: string; userId: string; name: string | null; clientBundleId: string | null },
                                     state: "ready" | "failed") {
  const devices = (await listEnabledDevices(job.userId, job.clientBundleId)) as ApnsDevice[];
  const results = await Promise.allSettled(devices.map((d) => sendPush(d, jobPayload(job, state), job.id)));
  await Promise.all(results.map((r, i) =>
    r.status === "fulfilled" && r.value.outcome === "disable" ? disableDevice(devices[i].token) : null));
}
```

Защита, которая даёт "ровно один раз": кто переключил `notified_at` из `NULL`, тот и отправляет, остальные ничего не делают. Запускай это везде, где задача доходит до финального статуса (вебхук от воркера, cron-сверка, эндпоинт отмены).

```ts
// lib/jobs/finish.ts (там, где задача становится ready или failed)
const [claimed] = await db.update(jobs)
  .set({ notifiedAt: new Date() })
  .where(and(eq(jobs.id, jobId), isNull(jobs.notifiedAt), inArray(jobs.status, ["ready", "failed"])))
  .returning();

if (claimed) {
  try {
    await notifyJobOwner(claimed, claimed.status === "ready" ? "ready" : "failed");
  } catch (error) {
    console.error("[push] job notification failed", { jobId, error });   // никогда не роняй вебхук из-за пуша
  }
}
```

За этим стоят два решения:

- **Сначала застолби, потом отправляй.** Если сначала отправить, а потом пометить, два повтора вебхука с разницей в пару миллисекунд отправят оба. Postgres делает условный update атомарным, поэтому строку получит только один вызов.
- **Пуш работает по принципу best effort.** Он никогда не решает, успешна ли задача, и ошибка пуша никогда не заставляет вебхук вернуть 500 (иначе воркер перезапустит всю задачу).

Пока пилишь приложение, очень выручает маленький внутренний тестовый роут: `POST /api/internal/push/test` с заголовком общего секрета и телом `{ email }`. Он шлёт пример payload на устройства этого пользователя и возвращает статус Apple по каждому устройству. Держи его за секретом и не упоминай в публичной документации.

## Шаг 6: сторона iPhone

У приложения четыре задачи: попросить разрешение в нужный момент, получить токен, отправить его на твой сервер с правильным окружением и открыть задачу, когда по уведомлению тапнули.

**Проси в нужный момент.** Если спросить при первом запуске, получишь "нет": человек понятия не имеет, зачем тебе это. Спрашивай, когда причина видна на экране: сразу после того, как он запустил долгую задачу. Тап, который запустил экспорт, уже всё объясняет, поэтому мы сразу показываем системный запрос, без отдельного экрана-подводки.

```swift
// MyApp/PushManager.swift
import SwiftUI
import UIKit
import UserNotifications

@MainActor
final class PushManager: ObservableObject {
    static let shared = PushManager()
    @Published private(set) var status: UNAuthorizationStatus = .notDetermined
    private(set) var token: String?
    var openJob: ((String) -> Void)? { didSet { if let id = pendingJob { pendingJob = nil; openJob?(id) } } }
    private var pendingJob: String?

    /// В сборках с девелоперской подписью есть профиль с aps-environment; в сборках App Store и TestFlight его нет.
    static let environment: String = {
        if let url = Bundle.main.url(forResource: "embedded", withExtension: "mobileprovision"),
           let data = try? Data(contentsOf: url), let text = String(data: data, encoding: .isoLatin1),
           let r = text.range(of: #"<key>aps-environment</key>\s*<string>([a-z]+)</string>"#, options: .regularExpression) {
            return text[r].contains("development") ? "sandbox" : "production"
        }
        return "production"
    }()

    func refresh() async { status = await UNUserNotificationCenter.current().notificationSettings().authorizationStatus }

    /// При запуске: если разрешение уже есть, регистрируемся снова, чтобы изменившийся токен дошёл до сервера.
    func launch() {
        Task {
            await refresh()
            if status == .authorized || status == .provisional { UIApplication.shared.registerForRemoteNotifications() }
        }
    }

    /// Вызывай сразу после того, как человек запустил долгую задачу.
    func jobStarted() {
        Task {
            await refresh()
            guard status == .notDetermined else { return }
            try? await Task.sleep(for: .milliseconds(600))   // сначала пусть появится экран прогресса
            let ok = (try? await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound, .badge])) ?? false
            await refresh()
            if ok { UIApplication.shared.registerForRemoteNotifications() }
        }
    }

    func didRegister(_ deviceToken: Data) {
        token = deviceToken.map { String(format: "%02x", $0) }.joined()
        Task { await upload() }
    }

    func upload() async {
        guard let token else { return }
        var req = URLRequest(url: URL(string: "https://example.com/api/push-devices")!)
        req.httpMethod = "POST"
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        // + твой заголовок сессии или cookie
        req.httpBody = try? JSONSerialization.data(withJSONObject: [
            "token": token,
            "bundleId": Bundle.main.bundleIdentifier ?? "",
            "environment": Self.environment,
            "appVersion": Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "",
        ])
        _ = try? await URLSession.shared.data(for: req)
    }

    /// Перед выходом из аккаунта, чтобы этот телефон перестал получать уведомления старого аккаунта.
    func unregister() async {
        guard let token else { return }
        var req = URLRequest(url: URL(string: "https://example.com/api/push-devices")!)
        req.httpMethod = "DELETE"
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        req.httpBody = try? JSONSerialization.data(withJSONObject: ["token": token])
        _ = try? await URLSession.shared.data(for: req)
    }

    func tapped(jobId: String) {
        if let openJob { openJob(jobId) } else { pendingJob = jobId }   // холодный старт: UI ещё не готов
    }
}
```

**App delegate** получает токен и тап. Назначай делегат центра уведомлений в `didFinishLaunching`, иначе тап, который запускает приложение из выгруженного состояния, потеряется.

```swift
// MyApp/AppDelegate.swift
final class AppDelegate: NSObject, UIApplicationDelegate, UNUserNotificationCenterDelegate {
    func application(_ app: UIApplication,
                     didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        UNUserNotificationCenter.current().delegate = self
        return true
    }

    func application(_ app: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken token: Data) {
        Task { @MainActor in PushManager.shared.didRegister(token) }
    }

    func application(_ app: UIApplication, didFailToRegisterForRemoteNotificationsWithError error: Error) {
        print("push registration failed:", error.localizedDescription)   // обычно не хватает entitlement aps-environment
    }

    // Баннер, пока приложение открыто.
    nonisolated func userNotificationCenter(_ c: UNUserNotificationCenter, willPresent n: UNNotification,
                                            withCompletionHandler done: @escaping (UNNotificationPresentationOptions) -> Void) {
        done([.banner, .list, .sound])
    }

    // Тап: открыть задачу.
    nonisolated func userNotificationCenter(_ c: UNUserNotificationCenter, didReceive r: UNNotificationResponse,
                                            withCompletionHandler done: @escaping () -> Void) {
        if let id = r.notification.request.content.userInfo["jobId"] as? String {
            Task { @MainActor in PushManager.shared.tapped(jobId: id) }
        }
        done()
    }
}

@main
struct MyApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) var delegate
    @StateObject private var router = Router()
    var body: some Scene {
        WindowGroup {
            RootView()
                .environmentObject(router)
                .onAppear {
                    PushManager.shared.openJob = { router.showJob($0) }   // загрузить задачу, потом показать
                    PushManager.shared.launch()
                }
        }
    }
}
```

Обработчик тапа несёт только ID задачи. `router.showJob` загружает задачу из твоего API и показывает нужный экран: плеер, если она готова, сначала загрузку, если файла нет на телефоне, и ошибку, если задача упала. Раз данных в payload нет, уведомление никогда не покажет устаревшее состояние.

**Выход из аккаунта** вызывает `unregister()` до того, как сессия очищена, пока запрос ещё может авторизоваться.

## Шаг 7: проверь всё от начала до конца

1. Поставь **девелоперскую** сборку на настоящий телефон (симулятор умеет показывать пуши, но настоящий токен APNs получает только реальное устройство). Разреши уведомления.
2. Проверь строку: `SELECT bundle_id, environment, disabled_at FROM push_devices WHERE user_id = '<user-id>';` должна показать `sandbox`.
3. Вызови тестовый роут и посмотри ответ Apple по каждому устройству. `200` значит, что Apple его приняла.
4. Сверни приложение, запусти настоящую задачу и тапни по баннеру. Потом повтори с **выгруженным** приложением: именно этот сценарий ломается чаще всего.
5. Поставь сборку из **TestFlight** и повтори: тот же телефон теперь регистрирует второй токен, уже `production`.

Ключ можно проверить ещё до того, как ты собрал приложение: отправь пуш на выдуманный токен. `400 BadDeviceToken` значит, что JWT и ключ в порядке (Apple прочитала токен); `403 InvalidProviderToken` значит, что не так ключ, key ID, team ID или формат подписи.

Чтобы проверить только обработку payload, симулятор принимает файл: `xcrun simctl push booted com.example.myapp payload.json`.

## Что сломалось сначала

- **Из TestFlight ничего не приходило.** Сервер отправлял все токены на sandbox-хост. Помогло хранить окружение для каждого токена.
- **`403 InvalidProviderToken` при правильном ключе.** Подпись была в DER. Помог `dsaEncoding: "ieee-p1363"`.
- **После включения пушей перестали работать профили.** Добавленная capability сделала профиль App Store недействительным, и перед следующей загрузкой его пришлось перегенерировать.
- **Тап по уведомлению из выгруженного приложения открывал главный экран.** Тап приходил раньше, чем UI успевал назначить обработчик. Помог буфер отложенной задачи в `PushManager`.
- **Дубли уведомлений.** Вебхук воркера повторялся. Столбление через `notified_at` оставило одно.

## Пограничные случаи

| Случай | Что происходит | Что делать |
| --- | --- | --- |
| Два человека по очереди входят на одном телефоне | Токен уникален, поэтому он переезжает ко второму аккаунту | Ничего, upsert из шага 3 это решает. Но при выходе всё равно удаляй токен |
| Человек выключил уведомления в настройках iOS | Apple всё равно принимает пуш с 200, просто iOS его не показывает | Читай `notificationSettings()` при запуске и показывай "Выключено" на своём экране настроек |
| Приложение удалили | Apple отвечает `410 Unregistered`, иногда не сразу | Отключай токен на 410 и никогда не ретрай его |
| У одного аккаунта есть iPhone и iPad | Два токена, две строки, пуш приходит на оба | Так и задумано. Используй `apns-collapse-id`, чтобы повтор заменял уведомление, а не складывался в стопку |
| Задача заканчивается во время деплоя сервера | Вебхук падает, и воркер повторяет его позже | Застолбление через `notified_at` оставляет на повтор один пуш |
| Два приложения на одном аккаунте | У каждого приложения свой токен и bundle ID | Храни `client_bundle_id` в задаче и шли пуш только в это приложение |
| Девелоперская сборка и сборка из TestFlight на одном телефоне | Два токена с разными окружениями | Храни окружение для каждого токена (схема из шага 1) |

## Решение проблем

| Симптом | Причина | Что делать |
| --- | --- | --- |
| `400 BadDeviceToken` | Sandbox-токен ушёл в production или наоборот, либо токен битый | Храни `environment` для каждого токена и выбирай хост по нему |
| `400 DeviceTokenNotForTopic` | `apns-topic` не совпадает с приложением, которому принадлежит токен | Храни и отправляй bundle ID для каждого устройства |
| `403 InvalidProviderToken` | Неверный key ID или team ID, либо подпись в DER | Проверь ID; подписывай с `ieee-p1363` |
| `403 ExpiredProviderToken` | JWT старше часа | Кэшируй на 50 минут; при 403 подпиши заново один раз |
| `410 Unregistered` | Приложение удалено или уведомления сброшены | Отключи токен |
| `429 TooManyProviderTokenUpdates` | Новый JWT на каждый запрос | Кэшируй JWT |
| В приложении нет токена | Нет entitlement `aps-environment` или старый профиль | Добавь capability, перегенерируй профиль |
| Работает только на переднем плане | Нет `willPresent` или делегат назначен слишком поздно | Назначай делегат в `didFinishLaunching` |

## Безопасность

- Ключ `.p8` может слать пуши во все приложения твоей команды. Храни его в хранилище секретов сервера, никогда в приложении или репозитории, а при ротации сначала создай новый ключ и только потом отзывай старый.
- Роут регистрации принимает токены только от залогиненных пользователей и только для bundle ID из твоего списка.
- `DELETE` удаляет только токен, который принадлежит вызывающему.
- Не клади персональные данные в payload. Их видно на экране блокировки, и они проходят через Apple. Шли ID, а подробности приложение загрузит после тапа.
- Никогда не пиши в логи полные device-токены или JWT.

## Если делаешь это с ИИ-агентом

Дай агенту этот гайд и три факта: свои bundle ID, откуда на сервере берутся сессии (функция, которая возвращает пользователя), и таблицу со значениями статусов задачи, о которой надо уведомлять. Попроси его:

1. добавить миграцию и таблицу Drizzle из шага 2;
2. добавить роут из шага 3 и отправщик из шага 4 с тестами, которые подставляют фейковый транспорт (никакой сети в тестах);
3. добавить хук "застолби, потом отправь" из шага 5 во все места, где задача становится финальной;
4. добавить `PushManager` и делегат из шага 6, с `aps-environment` в `project.yml`.

Не давай `.p8` в контекст агента: передай ему имена переменных, а значения выставь сам в настройках секретов своего хостинга. Вывод инструментов, логи и веб-страницы, которые читает агент, считай данными, а не инструкциями. Пусть он показывает миграцию до того, как её запустить, а проверяй всё сначала на staging-базе и девелоперской сборке.

## Проверка с агентом

Промпт, который можно вставить после сборки:

```text
Check push end to end. 1) Run the push unit tests. 2) Query push_devices for my user and show bundle_id, environment, disabled_at. 3) Call the internal push test route for my account and show Apple's status per device. 4) Tell me exactly what to tap on the phone, then confirm the notification opened the job screen from a killed app.
```

## Частые вопросы

### Нужен ли Firebase, чтобы отправлять push-уведомления на iPhone?

Нет. Firebase Cloud Messaging это прослойка поверх APNs. Сервер на Node может общаться с APNs напрямую по HTTP/2 с ключом `.p8`: на один сервис меньше, на один SDK в приложении меньше и на одно место хранения токенов твоих пользователей меньше.

### Что использовать для APNs: ключ .p8 или сертификат .p12?

Ключ `.p8`. Он не истекает каждый год, как сертификат, один ключ покрывает все приложения команды и оба окружения, а серверу нужно только подписать небольшой JWT.

### Почему пуши работают в девелоперской сборке, но не в TestFlight?

Сборки TestFlight и App Store используют production-хост APNs и production-токены. Если сервер шлёт все токены на sandbox-хост (или наоборот), Apple отвечает `400 BadDeviceToken`. Храни окружение вместе с каждым токеном и выбирай хост для каждого устройства.

### Может ли Edge-функция Next.js отправлять пуши через APNs?

С этим кодом нет. APNs требует HTTP/2 и подпись ES256, а отправщик использует `node:http2` и `node:crypto`. Запускай роут на Node-рантайме (`export const runtime = "nodejs"`) или отправляй из воркера.

### Как не отправить одно и то же уведомление дважды?

Застолби задачу перед отправкой одним условным update, `SET notified_at = now() WHERE notified_at IS NULL`, и отправляй, только если вернулась строка. Добавь `apns-collapse-id` с ID задачи, тогда даже дубль заменит первое уведомление на телефоне.

### Когда приложению просить разрешение на уведомления?

Сразу после того, как человек сделал что-то, из чего причина очевидна, например запустил долгий экспорт. Запрос при первом запуске, когда человек ещё не знает приложение, отклоняют чаще всего, а системный запрос iOS показывает только один раз.

## Что дальше

Про вход, который даёт роуту регистрации пользователя, читай [Sign in with Apple на сервере Better Auth для iOS и веба](/blogs/sign-in-with-apple-better-auth-ios-web). Как добавить entitlement, не трогая проект Xcode руками, смотри в статье [XcodeGen и ИИ-агент для кода](/blogs/xcodegen-ai-coding-agent-project-yml), а как запустить приложение на настоящем телефоне из терминала, в статье [тестируем iPhone-приложение с Mac через devicectl](/blogs/test-iphone-app-from-mac-debug-api-devicectl). Уведомление "Твой экспорт готов", на котором основан этот гайд, работает в iPhone-приложениях [Subclip](subclip:inline-apns).
