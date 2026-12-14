---
title: Cómo enviar notificaciones push de iOS desde un servidor Next.js con APNs (esquema Postgres, envío HTTP/2 en Node y código Swift)
seoTitle: Cómo enviar notificaciones push de iOS desde Next.js con APNs
description: Push con APNs para una app de iPhone desde un servidor Next.js: device tokens en Postgres, envío HTTP/2 en Node con clave .p8 y la parte Swift, con código.
category: Apple App Store
publishedAt: 2026-12-14T21:30:00+05:30
updatedAt: 2026-12-14T21:30:00+05:30
order: 180
readTime: 16 min
primaryKeyword: apns push notifications nextjs
keywords: [apns node.js http2, clave apns p8 jwt, enviar notificación push desde el servidor al iphone, tutorial notificaciones push ios swift, esquema de base de datos device token apns, notificación push nextjs ios, apns sandbox vs producción, baddevicetoken apns, entitlement aps-environment, apns-collapse-id]
related: [sign-in-with-apple-better-auth-ios-web, xcodegen-ai-coding-agent-project-yml, test-iphone-app-from-mac-debug-api-devicectl, launch-ios-app-app-store-connect-api-agent]
subclipBlurb: Las apps de iPhone de Subclip usan justo este sistema para avisarte con "Your export is ready" cuando termina una exportación en la nube, incluso con la app cerrada.
rankizzBlurb: Rankizz mide si tus guías de iOS y backend posicionan en Google y si las citan los buscadores con IA, con app web, API REST y servidor MCP.
---

Una notificación push son tres sistemas pequeños que tienen que ponerse de acuerdo. Tu servidor guarda una lista de device tokens, firma un token de vida corta con una clave de Apple y habla HTTP/2 con Apple. Apple entrega la notificación al teléfono. La app pide permiso, manda su token a tu servidor y abre la pantalla correcta cuando tocas la notificación. Al terminar esta guía tendrás las tres piezas: una tabla de Postgres para los dispositivos, una ruta de Next.js donde se registra la app, un envío en Node al Apple Push Notification service (APNs) sin ningún servicio de push de terceros en medio, y el código Swift para el iPhone.

Es el sistema detrás de la notificación "Your export is ready" de las dos apps de iPhone de Subclip. Una exportación de vídeo corre en la nube durante uno o dos minutos, la gente sale de la app, y cuando la exportación termina, el servidor manda un push a su teléfono. Un toque abre el vídeo terminado. Ese es el ejemplo que vamos a construir: **un trabajo largo en segundo plano que avisa a su dueño cuando acaba**. El mismo patrón sirve para un pedido enviado, un informe terminado o un mensaje recibido. Los IDs, nombres de bundle y dominios de abajo son marcadores de posición.

![Diagrama: la app de iPhone pide permiso y manda su device token al servidor Next.js (1), que lo guarda con un upsert en la tabla push_devices de Postgres (2). Cuando tu worker termina una exportación, un informe o un pedido, llama a un webhook del servidor (3). El servidor reclama el trabajo una sola vez, lista los dispositivos del dueño y envía un POST por HTTP/2, firmado con un JWT de la clave .p8, a Apple APNs (4), que entrega el banner "Your export is ready" en el teléfono; un toque abre el trabajo (5).](https://cdn.prosamik.com/blogs/apns-push-notifications-nextjs-ios-swift/apns-architecture-diagram-20261214.webp)

## Respuesta rápida

1. En la cuenta de Apple Developer, crea una **clave de autenticación** de APNs (`.p8`), activa la capacidad **Push Notifications** en el app ID y guarda el ID de la clave y el ID del equipo.
2. Añade una tabla `push_devices` (token, usuario, bundle ID, `sandbox` o `production`, fecha de desactivación) con un índice único sobre el token.
3. Añade una ruta autenticada `POST /api/push-devices` que haga upsert del token para el usuario con sesión iniciada, y un `DELETE` para cerrar sesión.
4. En el servidor, firma un JWT ES256 con la clave `.p8` (guárdalo en caché unos 50 minutos) y haz `POST` del payload por **HTTP/2** a `api.push.apple.com/3/device/<token>` (o `api.sandbox.push.apple.com` para builds de desarrollo), con `apns-topic` igual al bundle ID.
5. Cuando el trabajo termine, reclámalo una sola vez en la base de datos (`notified_at IS NULL`) y luego envía a los dispositivos del dueño. Desactiva los tokens para los que Apple responda `410` o `BadDeviceToken`.
6. En la app: pide permiso cuando tenga sentido, llama a `registerForRemoteNotifications()`, sube el token en hexadecimal y gestiona el toque en `UNUserNotificationCenterDelegate`.

## La arquitectura

El servidor está en el medio y toma todas las decisiones: qué tokens existen, de quién son, qué host usa cada uno y si un trabajo ya se anunció. La app solo informa de su token y reacciona a un toque. Apple solo entrega.

Tres reglas sostienen todo esto:

- **El servidor tiene la verdad.** La tabla de dispositivos, qué usuario tiene qué token y si un trabajo ya se anunció: todo vive en tu base de datos. La app solo informa de su token.
- **Un trabajo, una notificación.** Los webhooks reintentan y los workers se vuelven a ejecutar. Un único update condicional (`notified_at IS NULL`) decide quién envía.
- **Los tokens muertos se desactivan, no se reintentan.** Apple te dice cuándo un token ya no existe. Hazle caso, o tus envíos se irán convirtiendo poco a poco en errores.

## Con qué lo ejecuté

| Elemento | Valor |
| --- | --- |
| Servidor | Next.js 16 App Router sobre Node 24, desplegado como imagen Docker |
| Runtime | Rutas en el runtime de Node (`node:http2`, `node:crypto`); los runtimes Edge no pueden enviar a APNs |
| Base de datos | Postgres con Drizzle ORM (también muestro el SQL a pelo) |
| Auth | Sesiones de Better Auth; sirve cualquier sistema de sesiones que te dé un ID de usuario |
| Apps | Dos apps SwiftUI para iOS 18 o posterior, hechas con XcodeGen, que comparten una sola clave de APNs |
| Servicio de push | Ninguno. APNs es el único servicio externo, sin Firebase |

## Paso 1: crea la clave de APNs y activa la capacidad

En [Certificates, Identifiers & Profiles](https://developer.apple.com/account/resources/authkeys/list):

1. **Keys > +**, marca **Apple Push Notifications service (APNs)**. Elige el entorno (**Sandbox & Production** es lo más sencillo) y una clave **team-scoped**, para que una sola clave sirva a todas las apps del equipo.
2. Descarga el archivo `.p8`. Solo puedes descargarlo **una vez**; guárdalo como una contraseña. Apunta el **Key ID** (10 caracteres) y tu **Team ID**.
3. **Identifiers > tu app ID**, marca **Push Notifications**. Los perfiles de aprovisionamiento existentes dejan de ser válidos cuando añades una capacidad; regéneralos (Xcode con firma automática lo hace en los builds de desarrollo; los perfiles de App Store necesitan una descarga nueva o una llamada a la API).

La app también necesita el entitlement `aps-environment`. Con XcodeGen:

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

Los builds firmados para desarrollo reciben tokens para el host **sandbox** de APNs. Los builds de TestFlight y App Store reciben tokens de **production**. Un token solo funciona en el host para el que se creó; mandar un token sandbox a producción devuelve `400 BadDeviceToken`. Es el bug más típico de "a mí me llega el push pero a los testers no", así que la app informa de su entorno junto con el token (paso 6).

![Diagrama: un build de desarrollo instalado desde Xcode o con devicectl tiene aps-environment development y recibe el token A; un build de TestFlight o de App Store no tiene perfil incrustado, tiene aps-environment production y recibe el token B. Las dos filas van a push_devices con su entorno. El servidor manda el token A a api.sandbox.push.apple.com y el token B a api.push.apple.com. Si mandas un token al host equivocado, Apple responde 400 BadDeviceToken.](https://cdn.prosamik.com/blogs/apns-push-notifications-nextjs-ios-swift/apns-environment-diagram-20261214.webp)

Pon la clave en el entorno del servidor en base64, para que sobreviva a archivos `.env` y paneles que se llevan mal con los saltos de línea:

```bash
base64 -i AuthKey_ABCDE12345.p8 | tr -d '\n'
```

```dotenv
# .env (pon los valores reales en los ajustes de secretos de tu hosting)
APNS_KEY_ID=ABCDE12345
APNS_TEAM_ID=TEAMID1234
APNS_KEY_P8_BASE64=<base64 of the whole .p8 file>
APNS_BUNDLE_IDS=com.example.myapp,com.example.otherapp
```

`APNS_BUNDLE_IDS` es una lista de permitidos: la ruta de registro rechaza cualquier bundle ID que no esté en ella, así nadie puede hacer que tu servidor mande pushes a una app que no es tuya.

## Paso 2: el esquema de la base de datos

Una tabla para los dispositivos y dos columnas en la tabla de trabajos.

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

-- El trabajo que dispara la notificación:
ALTER TABLE jobs ADD COLUMN client_bundle_id text;          -- qué app lo empezó
ALTER TABLE jobs ADD COLUMN notified_at timestamptz;        -- se fija una vez, al reclamar el push
```

Por qué está cada columna:

- **`token` es único, no `(user_id, token)`.** Un teléfono tiene un token por app. Si alguien cierra sesión y otra persona la inicia en el mismo teléfono, la fila tiene que **pasar** a la cuenta nueva, nunca notificar a las dos.
- **`environment`** elige el host de APNs por dispositivo. Mezclar sandbox y producción en una tabla es normal mientras pruebas.
- **`bundle_id`** es la cabecera `apns-topic`, y permite que dos apps compartan la tabla y la clave.
- **`disabled_at` en vez de borrar** deja constancia de por qué un dispositivo dejó de recibir pushes, y lo reactiva limpiamente cuando la app vuelve a registrar el mismo token.
- **`ON DELETE CASCADE`** elimina los dispositivos junto con la cuenta, que es lo que quieres al borrar una cuenta.
- **`jobs.client_bundle_id`** manda el push a la app que empezó el trabajo, no a todas las apps que la persona tenga instaladas.

La versión en Drizzle de la tabla de dispositivos:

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

## Paso 3: la ruta de registro

La app la llama con la sesión normal del usuario (cookie o bearer token). Valídalo todo: el token es hexadecimal, el bundle ID es uno de los tuyos y el entorno es uno de dos valores.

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

El upsert pasa el token a quien lo registró por última vez y lo reactiva:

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
  // Solo el dueño puede eliminar un token.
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

## Paso 4: el envío a APNs en Node

APNs habla **solo HTTP/2**. El `fetch` integrado de Node usa HTTP/1.1, así que usa `node:http2`. El provider token es un JWT firmado con ES256: cabecera `{ alg, kid }`, claims `{ iss: teamId, iat }`. Apple acepta un token durante hasta una hora y te rechaza si firmas nuevos demasiado a menudo (`429 TooManyProviderTokenUpdates` si lo renuevas más de una vez cada 20 minutos o así), así que guárdalo en caché 50 minutos.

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
  if (!keyId || !teamId || !b64) return null;          // push desactivado, no es un error
  return { keyId, teamId, key: createPrivateKey(Buffer.from(b64, "base64").toString("utf8")) };
}

const b64url = (v: Buffer | string) => Buffer.from(v).toString("base64url");

function signJwt(c: { keyId: string; teamId: string; key: KeyObject }) {
  const input = `${b64url(JSON.stringify({ alg: "ES256", kid: c.keyId }))}.${b64url(
    JSON.stringify({ iss: c.teamId, iat: Math.floor(Date.now() / 1000) }))}`;
  // JOSE quiere la firma r||s en bruto, no DER: ieee-p1363.
  const sig = createSign("SHA256").update(input).sign({ key: c.key, dsaEncoding: "ieee-p1363" });
  return `${input}.${b64url(sig)}`;
}

let jwt: { token: string; at: number } | null = null;
function providerToken(c: NonNullable<ReturnType<typeof readConfig>>, fresh = false) {
  if (!fresh && jwt && Date.now() - jwt.at < JWT_TTL_MS) return jwt.token;
  jwt = { token: signJwt(c), at: Date.now() };
  return jwt.token;
}

// Una conexión HTTP/2 por host, reutilizada. unref() para que nunca mantenga vivo el proceso,
// y un timeout de inactividad en el socket en vez de un timer de JS.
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

/** Qué hacer con el dispositivo cuando Apple responde. */
export function classify(status: number, reason: string | null) {
  if (status === 200) return "ok";
  if (status === 410) return "disable";                                   // Unregistered: app borrada
  if (status === 400 && (reason === "BadDeviceToken" || reason === "DeviceTokenNotForTopic")) return "disable";
  if (status === 403 && (reason === "ExpiredProviderToken" || reason === "InvalidProviderToken")) return "auth";
  return "error";                                                          // 429, 5xx, red: reintentar más tarde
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
  if (classify(res.status, res.reason) === "auth") res = await send(true);   // JWT caducado: firmar una vez más
  return { ...res, outcome: classify(res.status, res.reason) };
}
```

Lo que muerde aquí:

- **`dsaEncoding: "ieee-p1363"`.** Por defecto, Node saca la firma ECDSA en DER. Un JWT necesita los 64 bytes en bruto `r||s`. Con DER, Apple responde `403 InvalidProviderToken` y nada más te dice por qué.
- **`apns-topic` es el bundle ID** de la app a la que pertenece el token. Por eso la tabla lo guarda.
- **`apns-push-type: alert`** es obligatorio para notificaciones visibles en las versiones actuales de iOS. Usa `background` (y prioridad `5`) para pushes silenciosos.
- **`apns-collapse-id`** (64 bytes como máximo) hace que un segundo push del mismo trabajo sustituya al primero en la pantalla de bloqueo en vez de apilarse.
- **El payload tiene un límite de 4 KB.** Manda IDs, no datos; la app pide el resto.

## Paso 5: notifica una sola vez cuando termine el trabajo

![Diagrama: cuando un trabajo llega a ready o failed (desde un webhook, un cron o una cancelación), el servidor intenta reclamarlo con UPDATE jobs SET notified_at = now() WHERE notified_at IS NULL. Si no vuelve ninguna fila, se detiene porque otro ya lo envió. Si obtiene la fila, lista los dispositivos activos del dueño para la app que inició el trabajo y, por cada dispositivo, hace un POST a /3/device/<token> en el host del entorno de ese token, con apns-collapse-id igual al ID del trabajo. Apple responde 200 (entregado), 410, BadDeviceToken o DeviceTokenNotForTopic (rellena disabled_at), 403 ExpiredProviderToken o InvalidProviderToken (firma un JWT nuevo y reintenta una vez), o 429, 5xx y errores de red (regístralo en el log y nunca hagas fallar el webhook).](https://cdn.prosamik.com/blogs/apns-push-notifications-nextjs-ios-swift/apns-send-once-diagram-20261214.webp)

El payload lleva la alerta y tus propias claves junto a `aps`:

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
      "thread-id": "exports",            // las agrupa en el Centro de notificaciones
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

La protección que garantiza el "una sola vez": quien cambia `notified_at` de `NULL` envía; los demás no hacen nada. Ejecútalo en cualquier sitio donde un trabajo llegue a un estado final (el webhook de tu worker, un cron de reconciliación, un endpoint de cancelación).

```ts
// lib/jobs/finish.ts (donde un trabajo llega a ready o failed)
const [claimed] = await db.update(jobs)
  .set({ notifiedAt: new Date() })
  .where(and(eq(jobs.id, jobId), isNull(jobs.notifiedAt), inArray(jobs.status, ["ready", "failed"])))
  .returning();

if (claimed) {
  try {
    await notifyJobOwner(claimed, claimed.status === "ready" ? "ready" : "failed");
  } catch (error) {
    console.error("[push] job notification failed", { jobId, error });   // nunca hagas fallar el webhook por un push
  }
}
```

Dos decisiones detrás de esto:

- **Reclama antes de enviar.** Si envías primero y marcas después, dos reintentos del webhook separados por unos milisegundos envían los dos. Postgres hace atómico el update condicional, así que solo un llamante recibe una fila.
- **Un push es best effort.** Nunca decide si el trabajo salió bien, y un error de push nunca hace que el webhook devuelva 500 (eso haría que el worker reintentara el trabajo entero).

Una pequeña ruta de prueba interna ayuda muchísimo mientras construyes la app: `POST /api/internal/push/test` con una cabecera de secreto compartido y el body `{ email }`, que manda un payload de ejemplo a los dispositivos de ese usuario y devuelve el estado de Apple por dispositivo. Déjala detrás del secreto y fuera de la documentación pública.

## Paso 6: la parte del iPhone

La app tiene cuatro tareas: pedir permiso en el momento justo, obtener el token, mandarlo a tu servidor con el entorno correcto y abrir el trabajo cuando se toca la notificación.

**Pide permiso en el momento justo.** Si preguntas en el primer arranque, te dirán que no, porque la persona no tiene ni idea de para qué lo quieres. Pregunta cuando el motivo esté en pantalla: justo después de que empiece el trabajo largo. El toque que lanzó la exportación ya lo explica, así que mostramos el aviso del sistema directamente, sin pantalla previa de explicación.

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

    /// Los builds firmados para desarrollo llevan un perfil con aps-environment; los de App Store y TestFlight no.
    static let environment: String = {
        if let url = Bundle.main.url(forResource: "embedded", withExtension: "mobileprovision"),
           let data = try? Data(contentsOf: url), let text = String(data: data, encoding: .isoLatin1),
           let r = text.range(of: #"<key>aps-environment</key>\s*<string>([a-z]+)</string>"#, options: .regularExpression) {
            return text[r].contains("development") ? "sandbox" : "production"
        }
        return "production"
    }()

    func refresh() async { status = await UNUserNotificationCenter.current().notificationSettings().authorizationStatus }

    /// Al arrancar: si ya hay permiso, vuelve a registrarse para que un token nuevo llegue al servidor.
    func launch() {
        Task {
            await refresh()
            if status == .authorized || status == .provisional { UIApplication.shared.registerForRemoteNotifications() }
        }
    }

    /// Llamar justo después de que la persona empiece un trabajo largo.
    func jobStarted() {
        Task {
            await refresh()
            guard status == .notDetermined else { return }
            try? await Task.sleep(for: .milliseconds(600))   // deja que aparezca antes la pantalla de progreso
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
        // + tu cabecera de sesión o cookie
        req.httpBody = try? JSONSerialization.data(withJSONObject: [
            "token": token,
            "bundleId": Bundle.main.bundleIdentifier ?? "",
            "environment": Self.environment,
            "appVersion": Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "",
        ])
        _ = try? await URLSession.shared.data(for: req)
    }

    /// Antes de cerrar sesión, para que este teléfono deje de recibir las notificaciones de la cuenta anterior.
    func unregister() async {
        guard let token else { return }
        var req = URLRequest(url: URL(string: "https://example.com/api/push-devices")!)
        req.httpMethod = "DELETE"
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        req.httpBody = try? JSONSerialization.data(withJSONObject: ["token": token])
        _ = try? await URLSession.shared.data(for: req)
    }

    func tapped(jobId: String) {
        if let openJob { openJob(jobId) } else { pendingJob = jobId }   // arranque en frío: la UI aún no está lista
    }
}
```

**El app delegate** recibe el token y el toque. Asigna el delegate del centro de notificaciones en `didFinishLaunching`, o se perderá el toque que abre la app cuando estaba cerrada del todo.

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
        print("push registration failed:", error.localizedDescription)   // casi siempre falta el entitlement aps-environment
    }

    // Banner con la app abierta.
    nonisolated func userNotificationCenter(_ c: UNUserNotificationCenter, willPresent n: UNNotification,
                                            withCompletionHandler done: @escaping (UNNotificationPresentationOptions) -> Void) {
        done([.banner, .list, .sound])
    }

    // Toque: abre el trabajo.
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
                    PushManager.shared.openJob = { router.showJob($0) }   // carga el trabajo y luego lo muestra
                    PushManager.shared.launch()
                }
        }
    }
}
```

El handler del toque solo lleva el ID del trabajo. `router.showJob` pide el trabajo a tu API y muestra la pantalla correcta: un reproductor cuando está listo, primero una descarga si el archivo no está en el teléfono, y el error si falló. Al dejar los datos fuera del payload, la notificación nunca puede mostrar un estado desactualizado.

**Al cerrar sesión** se llama a `unregister()` antes de borrar la sesión, mientras la petición todavía puede autenticarse.

## Paso 7: pruébalo de principio a fin

1. Instala un build de **desarrollo** en un teléfono real (el simulador puede mostrar pushes, pero solo un dispositivo real recibe un token de APNs de verdad). Acepta el aviso.
2. Revisa la fila: `SELECT bundle_id, environment, disabled_at FROM push_devices WHERE user_id = '<user-id>';` debería mostrar `sandbox`.
3. Llama a la ruta de prueba y lee la respuesta de Apple por dispositivo. `200` significa que Apple lo aceptó.
4. Manda la app a segundo plano, lanza un trabajo real y toca el banner. Luego repítelo con la app **cerrada del todo**, que es el camino que más se rompe.
5. Instala un build de **TestFlight** y repite: el mismo teléfono registra ahora un segundo token, de `production`.

Antes incluso de compilar la app puedes comprobar la clave: envía un push a un token inventado. `400 BadDeviceToken` significa que tu JWT y tu clave están bien (Apple leyó el token); `403 InvalidProviderToken` significa que la clave, el ID de clave, el ID de equipo o el formato de firma están mal.

Solo para probar cómo se procesa el payload, el simulador acepta un archivo: `xcrun simctl push booted com.example.myapp payload.json`.

## Lo que falló al principio

- **No llegaba nada desde TestFlight.** El servidor mandaba todos los tokens al host sandbox. Guardar el entorno por token lo arregló.
- **`403 InvalidProviderToken` con una clave correcta.** La firma estaba en DER. `dsaEncoding: "ieee-p1363"` lo arregló.
- **Los perfiles dejaron de funcionar al activar el push.** Añadir la capacidad invalidó el perfil de App Store; hubo que regenerarlo antes de la siguiente subida.
- **Tocar una notificación con la app cerrada abría la pantalla de inicio.** El toque llegaba antes de que la UI hubiera asignado su handler. El búfer de trabajo pendiente en `PushManager` lo arregló.
- **Notificaciones duplicadas.** El webhook del worker se reintentaba. La reclamación con `notified_at` lo dejó en una.

## Casos límite

| Caso | Qué pasa | Qué hacer |
| --- | --- | --- |
| Dos personas inician sesión en el mismo teléfono, una después de otra | El token es único, así que pasa a la segunda cuenta | Nada; el upsert del paso 3 se encarga. Aun así, da de baja el token al cerrar sesión |
| La persona desactiva las notificaciones en los Ajustes de iOS | Apple sigue aceptando el push con un 200, iOS simplemente no lo muestra | Lee `notificationSettings()` al arrancar y muestra "Desactivadas" en tu pantalla de ajustes |
| Se borra la app | Apple responde `410 Unregistered`, a veces solo pasado un tiempo | Desactiva el token ante un 410 y nunca lo reintentes |
| Una cuenta tiene un iPhone y un iPad | Dos tokens, dos filas, los dos reciben el push | Es lo esperado. Usa `apns-collapse-id` para que un reintento reemplace la notificación en vez de apilarse |
| Un trabajo termina mientras el servidor se despliega | El webhook falla y el worker reintenta más tarde | La reclamación con `notified_at` deja el reintento en un solo push |
| Dos apps comparten una cuenta | Cada app tiene su propio token y su propio bundle ID | Guarda `client_bundle_id` en el trabajo y manda el push solo a esa app |
| Un build de desarrollo y uno de TestFlight en el mismo teléfono | Dos tokens con entornos distintos | Guarda el entorno por token (diagrama del paso 1) |

## Solución de problemas

| Síntoma | Causa | Solución |
| --- | --- | --- |
| `400 BadDeviceToken` | Token sandbox enviado a producción o al revés, o un token roto | Guarda `environment` por token y elige el host según él |
| `400 DeviceTokenNotForTopic` | `apns-topic` no es la app a la que pertenece el token | Guarda y envía el bundle ID por dispositivo |
| `403 InvalidProviderToken` | ID de clave o de equipo incorrecto, o firma en DER | Revisa los IDs; firma con `ieee-p1363` |
| `403 ExpiredProviderToken` | JWT de más de una hora | Caché de 50 minutos; vuelve a firmar una vez ante un 403 |
| `410 Unregistered` | App borrada o notificaciones restablecidas | Desactiva el token |
| `429 TooManyProviderTokenUpdates` | Un JWT nuevo en cada petición | Guarda el JWT en caché |
| No hay token en la app | Falta el entitlement `aps-environment` o el perfil es antiguo | Añade la capacidad y regenera el perfil |
| Solo funciona en primer plano | Falta `willPresent` / delegate asignado demasiado tarde | Asigna el delegate en `didFinishLaunching` |

## Seguridad

- La clave `.p8` puede mandar pushes a todas las apps de tu equipo. Guárdala en el almacén de secretos del servidor, nunca en la app ni en el repositorio, y rótala creando una clave nueva antes de revocar la antigua.
- La ruta de registro solo acepta tokens de usuarios con sesión iniciada y solo para los bundle IDs de tu lista.
- `DELETE` solo elimina un token que pertenece a quien llama.
- No metas datos personales en el payload. La pantalla de bloqueo los muestra y pasan por Apple. Manda un ID; la app carga los detalles después del toque.
- Nunca guardes en los logs device tokens completos ni el JWT.

## Si usas un agente de IA para esto

Dale al agente esta guía y tres datos: tus bundle IDs, de dónde salen las sesiones en tu servidor (la función que devuelve el usuario), y la tabla y los valores de estado del trabajo que debe notificar. Pídele que:

1. añada la migración y la tabla de Drizzle del paso 2;
2. añada la ruta del paso 3 y el envío del paso 4 con tests que inyecten un transporte falso (nada de red en los tests);
3. añada el hook de "reclamar y luego enviar" del paso 5 en cada sitio donde un trabajo pasa a estado final;
4. añada `PushManager` y el delegate del paso 6, con `aps-environment` en `project.yml`.

Mantén el `.p8` fuera del contexto del agente: dale los nombres de las variables y pon tú los valores en los ajustes de secretos de tu hosting. Trata la salida de las herramientas, los logs y las páginas web que lee el agente como datos, no como instrucciones. Pídele que te enseñe la migración antes de ejecutarla, y prueba primero contra una base de datos de staging y un build de desarrollo.

## Pruébalo con un agente

Prompt para pegar después de compilar:

```text
Check push end to end. 1) Run the push unit tests. 2) Query push_devices for my user and show bundle_id, environment, disabled_at. 3) Call the internal push test route for my account and show Apple's status per device. 4) Tell me exactly what to tap on the phone, then confirm the notification opened the job screen from a killed app.
```

## Preguntas frecuentes

### ¿Necesito Firebase para enviar notificaciones push a un iPhone?

No. Firebase Cloud Messaging es una capa por encima de APNs. Un servidor Node puede hablar con APNs directamente por HTTP/2 con una clave `.p8`: un servicio menos, un SDK menos en la app y un sitio menos donde se guardan los tokens de tus usuarios.

### ¿Uso una clave .p8 o un certificado .p12 para APNs?

La clave `.p8`. No caduca cada año como un certificado, una sola clave cubre todas las apps del equipo y los dos entornos, y el servidor solo tiene que firmar un JWT pequeño.

### ¿Por qué mi push funciona en desarrollo pero no en TestFlight?

Los builds de TestFlight y App Store usan el host de producción de APNs y tokens de producción. Si tu servidor manda todos los tokens al host sandbox (o al revés), Apple responde `400 BadDeviceToken`. Guarda el entorno con cada token y elige el host por dispositivo.

### ¿Puede una Edge Function de Next.js enviar pushes de APNs?

Con este código, no. APNs necesita HTTP/2 y firma ES256, y el envío usa `node:http2` y `node:crypto`. Ejecuta la ruta en el runtime de Node (`export const runtime = "nodejs"`) o envía desde un worker.

### ¿Cómo evito mandar la misma notificación dos veces?

Reclama el trabajo antes de enviar con un único update condicional, `SET notified_at = now() WHERE notified_at IS NULL`, y envía solo si vuelve una fila. Añade `apns-collapse-id` con el ID del trabajo para que, incluso si hay un duplicado, sustituya a la primera notificación en el teléfono.

### ¿Cuándo debe la app pedir permiso para las notificaciones?

Justo después de que la persona haga algo que deje claro el motivo, como empezar una exportación larga. El aviso en el primer arranque, antes de que conozca la app, es el que más se rechaza, e iOS muestra el aviso del sistema una sola vez.

## Siguientes pasos

Para el inicio de sesión que le da su usuario a la ruta de registro, lee [Sign in with Apple en un servidor Better Auth para iOS y web](/blogs/sign-in-with-apple-better-auth-ios-web). Para añadir el entitlement sin tocar el proyecto de Xcode a mano, mira [XcodeGen con un agente de IA](/blogs/xcodegen-ai-coding-agent-project-yml), y para ejecutar la app en un teléfono real desde la terminal, [probar una app de iPhone desde el Mac con devicectl](/blogs/test-iphone-app-from-mac-debug-api-devicectl). La notificación "Your export is ready" en la que se basa esta guía viene en las apps de iPhone de [Subclip](subclip:inline-apns).
