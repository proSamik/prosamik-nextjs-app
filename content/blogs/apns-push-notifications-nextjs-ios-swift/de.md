---
title: So sendest du iOS-Push-Benachrichtigungen aus einem Next.js-Server mit APNs (Postgres-Schema, Node-HTTP/2-Sender und Swift-Code)
seoTitle: So sendest du iOS-Push-Benachrichtigungen aus Next.js mit APNs
description: APNs-Push für eine iPhone-App über einen Next.js-Server: Device-Tokens in Postgres, ein Node-HTTP/2-Sender mit .p8-Key und die Swift-Seite, mit Code.
category: Apple App Store
publishedAt: 2026-12-14T21:30:00+05:30
updatedAt: 2026-12-14T21:30:00+05:30
order: 180
readTime: 16 min
primaryKeyword: apns push notifications nextjs
keywords: [apns node.js http2, apns p8 key jwt, push-benachrichtigung vom server an iphone senden, ios push-benachrichtigungen tutorial swift, apns device token datenbank schema, nextjs push notification ios, apns sandbox vs production, baddevicetoken apns, aps-environment entitlement, apns-collapse-id]
related: [sign-in-with-apple-better-auth-ios-web, xcodegen-ai-coding-agent-project-yml, test-iphone-app-from-mac-debug-api-devicectl, launch-ios-app-app-store-connect-api-agent]
subclipBlurb: Die iPhone-Apps von Subclip nutzen genau dieses Setup, um dir "Your export is ready" zu melden, sobald ein Cloud-Export fertig ist, auch wenn die App geschlossen ist.
rankizzBlurb: Rankizz zeigt dir, ob deine iOS- und Backend-Anleitungen in Google ranken und von KI-Suchen zitiert werden, mit Web-App, REST-API und MCP-Server.
---

Eine Push-Benachrichtigung besteht aus drei kleinen Systemen, die sich einig sein müssen. Dein Server führt eine Liste von Device-Tokens, signiert mit einem Apple-Key ein kurzlebiges Token und spricht HTTP/2 mit Apple. Apple stellt die Nachricht aufs Handy zu. Die App fragt nach der Erlaubnis, schickt ihr Token an deinen Server und öffnet beim Tippen auf die Benachrichtigung den richtigen Screen. Nach dieser Anleitung hast du alle drei: eine Postgres-Tabelle für Geräte, eine Next.js-Route, bei der sich die App registriert, einen Node-Sender für den Apple Push Notification service (APNs) ohne fremden Push-Dienst dazwischen und den Swift-Code fürs iPhone.

Das ist das Setup hinter der Benachrichtigung "Your export is ready" in den zwei iPhone-Apps von Subclip. Ein Video-Export läuft ein, zwei Minuten in der Cloud, die Leute verlassen die App, und wenn der Export fertig ist, schickt der Server einen Push aufs Handy. Ein Tippen öffnet das fertige Video. Darauf baut das Beispiel auf: **ein langer Hintergrund-Job, der seinem Besitzer Bescheid gibt, wenn er fertig ist**. Dasselbe Muster passt auf eine verschickte Bestellung, einen fertigen Report oder eine neue Nachricht. IDs, Bundle-Namen und Domains unten sind Platzhalter.

![Diagramm: Die iPhone-App fragt nach der Erlaubnis und schickt ihr Device-Token an den Next.js-Server (1), der es per Upsert in die Tabelle push_devices in Postgres schreibt (2). Wenn dein Job-Worker einen Export, einen Report oder eine Bestellung fertig hat, ruft er einen Webhook auf dem Server auf (3). Der Server beansprucht den Job genau einmal, listet die Geräte des Besitzers auf und schickt einen HTTP/2-POST, signiert mit einem JWT aus dem .p8-Key, an Apple APNs (4). APNs stellt das Banner "Your export is ready" aufs Handy zu, und ein Tippen öffnet den Job (5).](https://cdn.prosamik.com/blogs/apns-push-notifications-nextjs-ios-swift/apns-architecture-diagram-20261214.webp)

## Die kurze Antwort

1. Leg im Apple-Developer-Account einen APNs-**Auth-Key** (`.p8`) an, aktiviere die Capability **Push Notifications** für die App-ID und notier dir Key-ID und Team-ID.
2. Leg eine Tabelle `push_devices` an (Token, User, Bundle-ID, `sandbox` oder `production`, Deaktivierungszeitpunkt) mit einem Unique-Index auf dem Token.
3. Bau eine authentifizierte Route `POST /api/push-devices`, die das Token für den angemeldeten User upsertet, und ein `DELETE` für den Logout.
4. Signiere auf dem Server ein ES256-JWT mit dem `.p8`-Key (etwa 50 Minuten cachen) und schick den Payload per `POST` über **HTTP/2** an `api.push.apple.com/3/device/<token>` (oder `api.sandbox.push.apple.com` für Development-Builds), mit `apns-topic` gleich der Bundle-ID.
5. Wenn der Job endet, beanspruche ihn einmal in der Datenbank (`notified_at IS NULL`) und sende dann an die Geräte des Besitzers. Deaktiviere Tokens, bei denen Apple mit `410` oder `BadDeviceToken` antwortet.
6. In der App: Frag zum passenden Zeitpunkt nach der Erlaubnis, ruf `registerForRemoteNotifications()` auf, lade das Hex-Token hoch und verarbeite das Tippen in `UNUserNotificationCenterDelegate`.

## Die Architektur

Der Server sitzt in der Mitte und trifft jede Entscheidung: welche Tokens es gibt, wem sie gehören, welchen Host jedes Token nutzt und ob ein Job schon gemeldet wurde. Die App meldet nur ihr Token und reagiert auf ein Tippen. Apple stellt nur zu.

Drei Regeln halten das zusammen:

- **Der Server kennt die Wahrheit.** Die Gerätetabelle, welchem User welches Token gehört und ob ein Job schon gemeldet wurde: All das liegt in deiner Datenbank. Die App meldet nur ihr Token.
- **Ein Job, eine Benachrichtigung.** Webhooks werden wiederholt, Worker laufen erneut. Ein einziges bedingtes Update (`notified_at IS NULL`) entscheidet, wer sendet.
- **Tote Tokens werden deaktiviert, nicht erneut versucht.** Apple sagt dir, wenn ein Token weg ist. Hör darauf, sonst werden deine Sends nach und nach zu Fehlern.

## Womit ich das getestet habe

| Punkt | Wert |
| --- | --- |
| Server | Next.js 16 App Router auf Node 24, deployt als Docker-Image |
| Runtime | Routen auf der Node-Runtime (`node:http2`, `node:crypto`), Edge-Runtimes können nicht an APNs senden |
| Datenbank | Postgres mit Drizzle ORM (reines SQL zeige ich auch) |
| Auth | Better-Auth-Sessions, jedes Session-System geht, solange es dir eine User-ID liefert |
| Apps | Zwei SwiftUI-Apps ab iOS 18, gebaut mit XcodeGen, die sich einen APNs-Key teilen |
| Push-Dienst | Keiner. APNs ist der einzige externe Dienst, kein Firebase |

## Schritt 1: APNs-Key anlegen und Capability aktivieren

In [Certificates, Identifiers & Profiles](https://developer.apple.com/account/resources/authkeys/list):

1. **Keys > +**, hak **Apple Push Notifications service (APNs)** an. Wähl die Umgebung (**Sandbox & Production** ist am einfachsten) und einen **team-scoped** Key, damit ein Key alle Apps im Team abdeckt.
2. Lade die `.p8`-Datei herunter. Das geht **nur einmal**, also bewahr sie auf wie ein Passwort. Notier dir die **Key ID** (10 Zeichen) und deine **Team ID**.
3. **Identifiers > deine App-ID**, hak **Push Notifications** an. Bestehende Provisioning-Profile werden ungültig, wenn du eine Capability hinzufügst. Erzeug sie neu (Xcode mit automatischem Signing macht das für Development-Builds, App-Store-Profile brauchen einen neuen Download oder einen API-Call).

Die App braucht außerdem das Entitlement `aps-environment`. Mit XcodeGen:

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

Development-signierte Builds bekommen Tokens für den **Sandbox**-Host von APNs. TestFlight- und App-Store-Builds bekommen **Production**-Tokens. Ein Token funktioniert nur auf dem Host, für den es erzeugt wurde. Schickst du ein Sandbox-Token an Production, kommt `400 BadDeviceToken` zurück. Das ist der häufigste Bug nach dem Motto "bei mir geht Push, bei den Testern nicht", deshalb meldet die App ihre Umgebung zusammen mit dem Token (Schritt 6).

![Diagramm: Ein Development-Build, installiert aus Xcode oder mit devicectl, hat aps-environment development und bekommt Token A. Ein TestFlight- oder App-Store-Build hat kein eingebettetes Profil, hat aps-environment production und bekommt Token B. Beide Zeilen landen mit ihrer Umgebung in push_devices. Der Server schickt Token A an api.sandbox.push.apple.com und Token B an api.push.apple.com. Geht ein Token an den falschen Host, antwortet Apple mit 400 BadDeviceToken.](https://cdn.prosamik.com/blogs/apns-push-notifications-nextjs-ios-swift/apns-environment-diagram-20261214.webp)

Leg den Key als Base64 in die Server-Umgebung, dann übersteht er `.env`-Dateien und Dashboards, die keine Zeilenumbrüche mögen:

```bash
base64 -i AuthKey_ABCDE12345.p8 | tr -d '\n'
```

```dotenv
# .env (die echten Werte setzt du in den Secret-Einstellungen deines Hosts)
APNS_KEY_ID=ABCDE12345
APNS_TEAM_ID=TEAMID1234
APNS_KEY_P8_BASE64=<base64 of the whole .p8 file>
APNS_BUNDLE_IDS=com.example.myapp,com.example.otherapp
```

`APNS_BUNDLE_IDS` ist eine Allowlist: Die Register-Route lehnt jede Bundle-ID ab, die nicht darin steht. So kann niemand deinen Server dazu bringen, an eine App zu pushen, die dir nicht gehört.

## Schritt 2: Das Datenbankschema

Eine Tabelle für Geräte, zwei Spalten in der Job-Tabelle.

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

-- Der Job, der die Benachrichtigung auslöst:
ALTER TABLE jobs ADD COLUMN client_bundle_id text;          -- welche App ihn gestartet hat
ALTER TABLE jobs ADD COLUMN notified_at timestamptz;        -- einmal gesetzt, wenn der Push beansprucht wird
```

Warum es jede Spalte gibt:

- **`token` ist unique, nicht `(user_id, token)`.** Ein Handy hat ein Token pro App. Meldet sich jemand ab und eine andere Person auf demselben Handy an, soll die Zeile zum neuen Account **wandern** und nie beide benachrichtigen.
- **`environment`** wählt den APNs-Host pro Gerät. Sandbox und Production in einer Tabelle zu mischen ist beim Testen ganz normal.
- **`bundle_id`** ist der Header `apns-topic` und erlaubt zwei Apps, sich Tabelle und Key zu teilen.
- **`disabled_at` statt Löschen** hält fest, warum ein Gerät keine Pushs mehr bekommt, und aktiviert es sauber wieder, wenn die App dasselbe Token erneut registriert.
- **`ON DELETE CASCADE`** entfernt die Geräte zusammen mit dem Account, genau das willst du beim Löschen eines Accounts.
- **`jobs.client_bundle_id`** schickt den Push an die App, die den Job gestartet hat, nicht an jede App, die die Person installiert hat.

Die Drizzle-Version der Gerätetabelle:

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

## Schritt 3: Die Register-Route

Die App ruft sie mit der normalen Session des Users auf (Cookie oder Bearer-Token). Prüf alles: Das Token ist hex, die Bundle-ID ist eine von deinen, die Umgebung ist einer von zwei Werten.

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

Das Upsert gibt ein Token an den, der es zuletzt registriert hat, und aktiviert es wieder:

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
  // Nur der Besitzer darf ein Token entfernen.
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

## Schritt 4: Der APNs-Sender in Node

APNs spricht **nur HTTP/2**. Das eingebaute `fetch` von Node nutzt HTTP/1.1, also nimm `node:http2`. Das Provider-Token ist ein mit ES256 signiertes JWT: Header `{ alg, kid }`, Claims `{ iss: teamId, iat }`. Apple akzeptiert ein Token bis zu einer Stunde lang und lehnt dich ab, wenn du zu oft neue signierst (`429 TooManyProviderTokenUpdates`, wenn du öfter als etwa alle 20 Minuten erneuerst). Cache es deshalb 50 Minuten.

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
  if (!keyId || !teamId || !b64) return null;          // Push ist aus, kein Fehler
  return { keyId, teamId, key: createPrivateKey(Buffer.from(b64, "base64").toString("utf8")) };
}

const b64url = (v: Buffer | string) => Buffer.from(v).toString("base64url");

function signJwt(c: { keyId: string; teamId: string; key: KeyObject }) {
  const input = `${b64url(JSON.stringify({ alg: "ES256", kid: c.keyId }))}.${b64url(
    JSON.stringify({ iss: c.teamId, iat: Math.floor(Date.now() / 1000) }))}`;
  // JOSE will die rohe r||s-Signatur, nicht DER: ieee-p1363.
  const sig = createSign("SHA256").update(input).sign({ key: c.key, dsaEncoding: "ieee-p1363" });
  return `${input}.${b64url(sig)}`;
}

let jwt: { token: string; at: number } | null = null;
function providerToken(c: NonNullable<ReturnType<typeof readConfig>>, fresh = false) {
  if (!fresh && jwt && Date.now() - jwt.at < JWT_TTL_MS) return jwt.token;
  jwt = { token: signJwt(c), at: Date.now() };
  return jwt.token;
}

// Eine HTTP/2-Verbindung pro Host, wiederverwendet. unref(), damit sie den Prozess nie am Leben hält,
// und ein Idle-Timeout am Socket statt eines JS-Timers.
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

/** Was nach der Antwort von Apple mit dem Gerät passiert. */
export function classify(status: number, reason: string | null) {
  if (status === 200) return "ok";
  if (status === 410) return "disable";                                   // Unregistered: App gelöscht
  if (status === 400 && (reason === "BadDeviceToken" || reason === "DeviceTokenNotForTopic")) return "disable";
  if (status === 403 && (reason === "ExpiredProviderToken" || reason === "InvalidProviderToken")) return "auth";
  return "error";                                                          // 429, 5xx, Netzwerk: später erneut versuchen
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
  if (classify(res.status, res.reason) === "auth") res = await send(true);   // veraltetes JWT: einmal neu signieren
  return { ...res, outcome: classify(res.status, res.reason) };
}
```

Was hier gern beißt:

- **`dsaEncoding: "ieee-p1363"`.** Node gibt ECDSA standardmäßig als DER aus. Ein JWT braucht aber die rohen 64 Byte `r||s`. Mit DER antwortet Apple `403 InvalidProviderToken`, und sonst sagt dir nichts, warum.
- **`apns-topic` ist die Bundle-ID** der App, zu der das Token gehört. Deshalb speichert die Tabelle sie.
- **`apns-push-type: alert`** ist auf aktuellem iOS für sichtbare Benachrichtigungen Pflicht. Für stille Pushs nimm `background` (und Priorität `5`).
- **`apns-collapse-id`** (höchstens 64 Byte) sorgt dafür, dass ein zweiter Push für denselben Job den ersten auf dem Sperrbildschirm ersetzt, statt sich darunter zu stapeln.
- **Der Payload darf höchstens 4 KB groß sein.** Schick IDs, keine Daten. Den Rest holt sich die App.

## Schritt 5: Genau einmal benachrichtigen, wenn der Job endet

![Diagramm: Wenn ein Job ready oder failed erreicht (über einen Webhook, einen Cron oder ein Cancel), versucht der Server, ihn mit UPDATE jobs SET notified_at = now() WHERE notified_at IS NULL zu beanspruchen. Kommt keine Zeile zurück, hört er auf, weil schon jemand anderes gesendet hat. Bekommt er die Zeile, listet er die aktiven Geräte des Besitzers für die App auf, die den Job gestartet hat, und schickt für jedes Gerät einen POST an /3/device/<token> auf dem Host, der zur Umgebung dieses Tokens passt, mit apns-collapse-id gleich der Job-ID. Apple antwortet mit 200 (zugestellt), mit 410, BadDeviceToken oder DeviceTokenNotForTopic (disabled_at setzen), mit 403 ExpiredProviderToken oder InvalidProviderToken (neues JWT signieren und einmal erneut versuchen) oder mit 429, 5xx und Netzwerkfehlern (loggen und den Webhook nie scheitern lassen).](https://cdn.prosamik.com/blogs/apns-push-notifications-nextjs-ios-swift/apns-send-once-diagram-20261214.webp)

Der Payload trägt den Alert und deine eigenen Keys neben `aps`:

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
      "thread-id": "exports",            // gruppiert sie in der Mitteilungszentrale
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

Die Absicherung für "genau einmal": Wer `notified_at` von `NULL` umschaltet, sendet. Alle anderen tun nichts. Führ das überall aus, wo ein Job einen Endzustand erreicht (der Webhook von deinem Worker, ein Reconcile-Cron, ein Cancel-Endpoint).

```ts
// lib/jobs/finish.ts (wo ein Job ready oder failed erreicht)
const [claimed] = await db.update(jobs)
  .set({ notifiedAt: new Date() })
  .where(and(eq(jobs.id, jobId), isNull(jobs.notifiedAt), inArray(jobs.status, ["ready", "failed"])))
  .returning();

if (claimed) {
  try {
    await notifyJobOwner(claimed, claimed.status === "ready" ? "ready" : "failed");
  } catch (error) {
    console.error("[push] job notification failed", { jobId, error });   // den Webhook nie wegen eines Pushs scheitern lassen
  }
}
```

Zwei Entscheidungen stecken dahinter:

- **Erst beanspruchen, dann senden.** Sendest du zuerst und markierst danach, senden zwei Webhook-Retries im Abstand weniger Millisekunden beide. Postgres macht das bedingte Update atomar, also bekommt nur ein Aufrufer eine Zeile zurück.
- **Ein Push ist Best Effort.** Er entscheidet nie darüber, ob der Job geklappt hat, und ein Push-Fehler lässt den Webhook nie mit 500 antworten (dann würde der Worker den ganzen Job wiederholen).

Beim Bauen der App hilft eine kleine interne Test-Route enorm: `POST /api/internal/push/test` mit einem Shared-Secret-Header und dem Body `{ email }`. Sie schickt einen Beispiel-Payload an die Geräte dieses Users und gibt pro Gerät den Status von Apple zurück. Lass sie hinter dem Secret und raus aus der öffentlichen Doku.

## Schritt 6: Die iPhone-Seite

Die App hat vier Aufgaben: im richtigen Moment fragen, das Token holen, es mit der richtigen Umgebung an deinen Server schicken und beim Tippen auf die Benachrichtigung den Job öffnen.

**Im richtigen Moment fragen.** Wer beim ersten Start fragt, bekommt ein "Nein", weil die Person keine Ahnung hat, wozu du das willst. Frag, wenn der Grund auf dem Screen steht: direkt nachdem sie den langen Job gestartet hat. Das Tippen, das den Export gestartet hat, erklärt es schon, deshalb zeigen wir direkt den System-Dialog, ohne vorgeschalteten Erklär-Screen.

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

    /// Development-signierte Builds haben ein Profil mit aps-environment, App-Store- und TestFlight-Builds nicht.
    static let environment: String = {
        if let url = Bundle.main.url(forResource: "embedded", withExtension: "mobileprovision"),
           let data = try? Data(contentsOf: url), let text = String(data: data, encoding: .isoLatin1),
           let r = text.range(of: #"<key>aps-environment</key>\s*<string>([a-z]+)</string>"#, options: .regularExpression) {
            return text[r].contains("development") ? "sandbox" : "production"
        }
        return "production"
    }()

    func refresh() async { status = await UNUserNotificationCenter.current().notificationSettings().authorizationStatus }

    /// Beim Start: Wenn schon erlaubt, erneut registrieren, damit ein geändertes Token beim Server ankommt.
    func launch() {
        Task {
            await refresh()
            if status == .authorized || status == .provisional { UIApplication.shared.registerForRemoteNotifications() }
        }
    }

    /// Direkt aufrufen, nachdem die Person einen langen Job gestartet hat.
    func jobStarted() {
        Task {
            await refresh()
            guard status == .notDetermined else { return }
            try? await Task.sleep(for: .milliseconds(600))   // erst den Fortschritts-Screen erscheinen lassen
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
        // + dein Session-Header oder Cookie
        req.httpBody = try? JSONSerialization.data(withJSONObject: [
            "token": token,
            "bundleId": Bundle.main.bundleIdentifier ?? "",
            "environment": Self.environment,
            "appVersion": Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "",
        ])
        _ = try? await URLSession.shared.data(for: req)
    }

    /// Vor dem Logout, damit dieses Handy keine Benachrichtigungen des alten Accounts mehr bekommt.
    func unregister() async {
        guard let token else { return }
        var req = URLRequest(url: URL(string: "https://example.com/api/push-devices")!)
        req.httpMethod = "DELETE"
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        req.httpBody = try? JSONSerialization.data(withJSONObject: ["token": token])
        _ = try? await URLSession.shared.data(for: req)
    }

    func tapped(jobId: String) {
        if let openJob { openJob(jobId) } else { pendingJob = jobId }   // Kaltstart: UI noch nicht bereit
    }
}
```

**Der App-Delegate** bekommt das Token und das Tippen. Setz den Delegate des Notification Centers in `didFinishLaunching`, sonst geht ein Tippen verloren, das die App aus dem beendeten Zustand startet.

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
        print("push registration failed:", error.localizedDescription)   // meist fehlt das Entitlement aps-environment
    }

    // Banner, während die App offen ist.
    nonisolated func userNotificationCenter(_ c: UNUserNotificationCenter, willPresent n: UNNotification,
                                            withCompletionHandler done: @escaping (UNNotificationPresentationOptions) -> Void) {
        done([.banner, .list, .sound])
    }

    // Tippen: den Job öffnen.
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
                    PushManager.shared.openJob = { router.showJob($0) }   // Job laden, dann anzeigen
                    PushManager.shared.launch()
                }
        }
    }
}
```

Der Tap-Handler trägt nur die Job-ID. `router.showJob` holt den Job von deiner API und zeigt den richtigen Screen: einen Player, wenn er fertig ist, vorher einen Download, wenn die Datei nicht auf dem Handy liegt, und den Fehler, wenn er fehlgeschlagen ist. Weil keine Daten im Payload stecken, zeigt die Benachrichtigung nie einen veralteten Stand.

**Beim Logout** ruft die App `unregister()` auf, bevor die Session gelöscht wird, solange sich der Request noch authentifizieren kann.

## Schritt 7: Von Anfang bis Ende testen

1. Spiel einen **Development**-Build auf ein echtes Handy (der Simulator kann Pushs anzeigen, aber nur ein echtes Gerät bekommt ein echtes APNs-Token). Bestätige den Dialog.
2. Prüf die Zeile: `SELECT bundle_id, environment, disabled_at FROM push_devices WHERE user_id = '<user-id>';` sollte `sandbox` zeigen.
3. Ruf die Test-Route auf und lies die Antwort von Apple pro Gerät. `200` heißt, Apple hat den Push angenommen.
4. Schick die App in den Hintergrund, starte einen echten Job und tipp auf das Banner. Dann das Ganze noch mal mit **beendeter** App, denn genau dieser Weg ist am häufigsten kaputt.
5. Installier einen **TestFlight**-Build und wiederhole das: Dasselbe Handy registriert jetzt ein zweites Token, diesmal `production`.

Noch bevor du die App überhaupt baust, kannst du den Key prüfen: Schick einen Push an ein erfundenes Token. `400 BadDeviceToken` heißt, JWT und Key passen (Apple hat das Token gelesen). `403 InvalidProviderToken` heißt, Key, Key-ID, Team-ID oder Signaturformat stimmen nicht.

Nur zum Testen der Payload-Verarbeitung nimmt der Simulator auch eine Datei: `xcrun simctl push booted com.example.myapp payload.json`.

## Was zuerst schiefging

- **Aus TestFlight kam nichts an.** Der Server hat jedes Token an den Sandbox-Host geschickt. Die Umgebung pro Token zu speichern hat das gelöst.
- **`403 InvalidProviderToken` trotz richtigem Key.** Die Signatur war DER. `dsaEncoding: "ieee-p1363"` hat das gelöst.
- **Profile gingen nach dem Aktivieren von Push nicht mehr.** Die neue Capability hat das App-Store-Profil ungültig gemacht, es musste vor dem nächsten Upload neu erzeugt werden.
- **Ein Tippen auf die Benachrichtigung bei beendeter App öffnete den Home-Screen.** Das Tippen kam an, bevor die UI ihren Handler gesetzt hatte. Der Puffer für den wartenden Job in `PushManager` hat das gelöst.
- **Doppelte Benachrichtigungen.** Der Webhook des Workers wurde wiederholt. Der Claim über `notified_at` hat daraus eine gemacht.

## Sonderfälle

| Fall | Was passiert | Was du tust |
| --- | --- | --- |
| Zwei Personen melden sich nacheinander auf demselben Handy an | Das Token ist unique, also wandert es zum zweiten Account | Nichts, das Upsert aus Schritt 3 erledigt das. Beim Logout das Token trotzdem abmelden |
| Die Person schaltet Benachrichtigungen in den iOS-Einstellungen aus | Apple nimmt den Push trotzdem mit 200 an, iOS zeigt ihn nur nicht | Beim Start `notificationSettings()` lesen und in deinem Einstellungs-Screen "Aus" anzeigen |
| Die App wird gelöscht | Apple antwortet mit `410 Unregistered`, manchmal erst nach einer Weile | Das Token bei 410 deaktivieren, nie erneut versuchen |
| Ein Account hat ein iPhone und ein iPad | Zwei Tokens, zwei Zeilen, beide bekommen den Push | So gewollt. Nutz `apns-collapse-id`, damit ein Retry den ersten Push ersetzt, statt sich zu stapeln |
| Ein Job endet, während der Server deployt wird | Der Webhook schlägt fehl und der Worker versucht es später erneut | Der Claim über `notified_at` sorgt dafür, dass auch der Retry nur einen Push auslöst |
| Zwei Apps teilen sich einen Account | Jede App hat ihr eigenes Token und ihre eigene Bundle-ID | `client_bundle_id` am Job speichern und nur an diese App pushen |
| Ein Dev-Build und ein TestFlight-Build auf einem Handy | Zwei Tokens mit unterschiedlichen Umgebungen | Die Umgebung pro Token speichern (Diagramm in Schritt 1) |

## Fehlerbehebung

| Symptom | Ursache | Lösung |
| --- | --- | --- |
| `400 BadDeviceToken` | Sandbox-Token an Production geschickt oder umgekehrt, oder ein kaputtes Token | `environment` pro Token speichern und den Host danach wählen |
| `400 DeviceTokenNotForTopic` | `apns-topic` ist nicht die App, zu der das Token gehört | Bundle-ID pro Gerät speichern und mitschicken |
| `403 InvalidProviderToken` | Falsche Key-ID oder Team-ID, oder eine DER-Signatur | IDs prüfen, mit `ieee-p1363` signieren |
| `403 ExpiredProviderToken` | JWT älter als eine Stunde | 50 Minuten cachen, bei 403 einmal neu signieren |
| `410 Unregistered` | App gelöscht oder Benachrichtigungen zurückgesetzt | Token deaktivieren |
| `429 TooManyProviderTokenUpdates` | Ein neues JWT pro Request | JWT cachen |
| Kein Token in der App | Entitlement `aps-environment` fehlt oder altes Profil | Capability hinzufügen, Profil neu erzeugen |
| Geht nur im Vordergrund | `willPresent` fehlt / Delegate zu spät gesetzt | Delegate in `didFinishLaunching` setzen |

## Sicherheit

- Mit dem `.p8`-Key kann man an jede App in deinem Team pushen. Bewahr ihn im Secret Store des Servers auf, nie in der App oder im Repository, und rotiere ihn, indem du erst einen neuen Key anlegst und dann den alten widerrufst.
- Die Register-Route nimmt Tokens nur von angemeldeten Usern an und nur für Bundle-IDs auf deiner Liste.
- `DELETE` entfernt nur ein Token, das dem Aufrufer gehört.
- Keine persönlichen Daten in den Payload. Der Sperrbildschirm zeigt sie an, und sie laufen über Apple. Schick eine ID, die App lädt die Details nach dem Tippen.
- Logge nie vollständige Device-Tokens oder das JWT.

## Wenn du dafür einen KI-Agenten nutzt

Gib dem Agenten diese Anleitung und drei Fakten: deine Bundle-IDs, woher die Sessions in deinem Server kommen (die Funktion, die den User zurückgibt), und Tabelle und Statuswerte des Jobs, der benachrichtigen soll. Bitte ihn dann:

1. die Migration und die Drizzle-Tabelle aus Schritt 2 anzulegen;
2. die Route aus Schritt 3 und den Sender aus Schritt 4 einzubauen, mit Tests, die einen Fake-Transport injizieren (kein Netzwerk in Tests);
3. den Hook "erst beanspruchen, dann senden" aus Schritt 5 an jeder Stelle einzubauen, an der ein Job final wird;
4. `PushManager` und den Delegate aus Schritt 6 einzubauen, mit `aps-environment` in der `project.yml`.

Halte die `.p8` aus dem Kontext des Agenten raus: Gib ihm die Variablennamen und setz die Werte selbst in den Secret-Einstellungen deines Hosts. Behandle Tool-Ausgaben, Logs und Webseiten, die der Agent liest, als Daten, nicht als Anweisungen. Lass dir die Migration zeigen, bevor er sie ausführt, und teste zuerst gegen eine Staging-Datenbank und einen Development-Build.

## Mit einem Agenten testen

Prompt zum Einfügen nach dem Build:

```text
Check push end to end. 1) Run the push unit tests. 2) Query push_devices for my user and show bundle_id, environment, disabled_at. 3) Call the internal push test route for my account and show Apple's status per device. 4) Tell me exactly what to tap on the phone, then confirm the notification opened the job screen from a killed app.
```

## Häufige Fragen

### Brauche ich Firebase, um Push-Benachrichtigungen an ein iPhone zu schicken?

Nein. Firebase Cloud Messaging ist eine Schicht über APNs. Ein Node-Server kann mit einem `.p8`-Key direkt über HTTP/2 mit APNs sprechen. Das ist ein Dienst weniger, ein SDK weniger in der App und ein Ort weniger, an dem die Tokens deiner User liegen.

### Soll ich für APNs einen .p8-Auth-Key oder ein .p12-Zertifikat nehmen?

Den `.p8`-Key. Er läuft nicht jedes Jahr ab wie ein Zertifikat, ein Key deckt alle Apps im Team und beide Umgebungen ab, und der Server muss nur ein kleines JWT signieren.

### Warum geht mein Push in Development, aber nicht in TestFlight?

TestFlight- und App-Store-Builds nutzen den Production-Host von APNs und Production-Tokens. Schickt dein Server jedes Token an den Sandbox-Host (oder umgekehrt), antwortet Apple mit `400 BadDeviceToken`. Speichere die Umgebung zu jedem Token und wähl den Host pro Gerät.

### Kann eine Next.js-Edge-Function APNs-Pushs senden?

Mit diesem Code nicht. APNs braucht HTTP/2 und ES256-Signaturen, und der Sender nutzt `node:http2` und `node:crypto`. Lass die Route auf der Node-Runtime laufen (`export const runtime = "nodejs"`) oder sende aus einem Worker.

### Wie verhindere ich, dass dieselbe Benachrichtigung zweimal rausgeht?

Beanspruche den Job vor dem Senden mit einem einzigen bedingten Update, `SET notified_at = now() WHERE notified_at IS NULL`, und sende nur, wenn eine Zeile zurückkommt. Setz zusätzlich `apns-collapse-id` auf die Job-ID, dann ersetzt selbst ein Duplikat die erste Benachrichtigung auf dem Handy.

### Wann sollte die App nach der Erlaubnis für Benachrichtigungen fragen?

Direkt nachdem die Person etwas getan hat, das den Grund offensichtlich macht, zum Beispiel einen langen Export zu starten. Ein Dialog beim ersten Start, bevor sie die App überhaupt kennt, wird am häufigsten abgelehnt, und iOS zeigt den System-Dialog nur ein einziges Mal.

## Nächste Schritte

Für den Login, der der Register-Route ihren User liefert, lies [Sign in with Apple auf einem Better-Auth-Server für iOS und Web](/blogs/sign-in-with-apple-better-auth-ios-web). Um das Entitlement hinzuzufügen, ohne das Xcode-Projekt von Hand anzufassen, schau dir [XcodeGen mit einem KI-Coding-Agent](/blogs/xcodegen-ai-coding-agent-project-yml) an, und um die App aus dem Terminal auf einem echten Handy zu starten, [eine iPhone-App vom Mac aus mit devicectl testen](/blogs/test-iphone-app-from-mac-debug-api-devicectl). Die Benachrichtigung "Your export is ready", auf der diese Anleitung basiert, steckt in den iPhone-Apps von [Subclip](subclip:inline-apns).
