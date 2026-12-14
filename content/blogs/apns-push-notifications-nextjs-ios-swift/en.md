---
title: How to Send iOS Push Notifications from a Next.js Server with APNs (Postgres Schema, Node HTTP/2 Sender and Swift Code)
seoTitle: How to Send iOS Push Notifications from Next.js with APNs
description: Build APNs push for an iPhone app on a Next.js server: device tokens in Postgres, a Node HTTP/2 sender with a .p8 key, and the Swift side, with code.
category: Apple App Store
publishedAt: 2026-12-14T21:30:00+05:30
updatedAt: 2026-12-14T21:30:00+05:30
order: 180
readTime: 16 min
primaryKeyword: apns push notifications nextjs
keywords: [apns node.js http2, apns p8 key jwt, send push notification from server to iphone, ios push notifications tutorial swift, apns device token database schema, nextjs push notification ios, apns sandbox vs production, baddevicetoken apns, aps-environment entitlement, apns-collapse-id]
related: [sign-in-with-apple-better-auth-ios-web, xcodegen-ai-coding-agent-project-yml, test-iphone-app-from-mac-debug-api-devicectl, launch-ios-app-app-store-connect-api-agent]
subclipBlurb: Subclip's iPhone apps use exactly this setup to tell you "Your export is ready" when a cloud export finishes, even when the app is closed.
rankizzBlurb: Rankizz tracks whether your iOS and backend guides rank on Google and get cited by AI search, with a web app, REST API and MCP server.
---

A push notification is three small systems that have to agree: your server keeps a list of device tokens, signs a short-lived token with an Apple key and talks HTTP/2 to Apple; Apple delivers to the phone; the app asks for permission, sends its token to your server and opens the right screen when the notification is tapped. After this guide you have all three: a Postgres table for devices, a Next.js route the app registers with, a Node sender for Apple Push Notification service (APNs) with no third-party push service in between, and the Swift code for the iPhone.

This is the setup behind the "Your export is ready" notification in Subclip's two iPhone apps. A video export runs in the cloud for a minute or two; people leave the app; when the export finishes, the server pushes to their phone and a tap opens the finished video. That is the example we build on: **a long background job that notifies its owner when it ends**. The same pattern fits an order that shipped, a report that finished or a message that arrived. IDs, bundle names and domains below are placeholders.

![Diagram: the iPhone app asks for permission and sends its device token to the Next.js server (1), which upserts it into the push_devices table in Postgres (2). When your job worker finishes an export, report or order it calls a webhook on the server (3). The server claims the job once, lists the owner's devices and sends an HTTP/2 POST signed with a JWT from the .p8 key to Apple APNs (4), which delivers the banner "Your export is ready" to the phone; a tap opens the job (5).](https://cdn.prosamik.com/blogs/apns-push-notifications-nextjs-ios-swift/apns-architecture-diagram-20261214.webp)

## Quick answer

1. In the Apple Developer account, create an APNs **auth key** (`.p8`), turn on the **Push Notifications** capability for the app ID, and keep the key ID and team ID.
2. Add a `push_devices` table (token, user, bundle ID, `sandbox` or `production`, disabled time) with a unique index on the token.
3. Add an authenticated `POST /api/push-devices` route that upserts the token for the signed-in user, and a `DELETE` for sign-out.
4. On the server, sign an ES256 JWT with the `.p8` key (cache it for about 50 minutes) and `POST` the payload over **HTTP/2** to `api.push.apple.com/3/device/<token>` (or `api.sandbox.push.apple.com` for development builds), with `apns-topic` set to the bundle ID.
5. When the job ends, claim it once in the database (`notified_at IS NULL`), then send to the owner's devices. Disable tokens Apple answers `410` or `BadDeviceToken` for.
6. In the app: ask permission when it makes sense, call `registerForRemoteNotifications()`, upload the hex token, and handle the tap in `UNUserNotificationCenterDelegate`.

## The architecture

The server sits in the middle and owns every decision: which tokens exist, who owns them, which host each one uses and whether a job was already announced. The app only reports its token and reacts to a tap. Apple only delivers.

Three rules hold this together:

- **The server owns the truth.** The device table, which user owns which token, and whether a job was already announced all live in your database. The app only reports its token.
- **One job, one notification.** Webhooks retry and workers re-run. A single conditional update (`notified_at IS NULL`) decides who sends.
- **Dead tokens get disabled, not retried.** Apple tells you when a token is gone. Listen, or your sends slowly turn into errors.

## What I ran this on

| Item | Value |
| --- | --- |
| Server | Next.js 16 App Router on Node 24, deployed as a Docker image |
| Runtime | Node runtime routes (`node:http2`, `node:crypto`); Edge runtimes can't send to APNs |
| Database | Postgres with Drizzle ORM (plain SQL shown too) |
| Auth | Better Auth sessions; any session system that gives you a user ID works |
| Apps | Two SwiftUI apps on iOS 18 and later, built with XcodeGen, sharing one APNs key |
| Push service | None. APNs is the only external service, no Firebase |

## Step 1: Create the APNs key and turn on the capability

In [Certificates, Identifiers & Profiles](https://developer.apple.com/account/resources/authkeys/list):

1. **Keys > +**, tick **Apple Push Notifications service (APNs)**. Choose the environment (**Sandbox & Production** is the simplest) and a **team-scoped** key so one key serves every app in the team.
2. Download the `.p8` file. You can download it **once**; store it like a password. Note the **Key ID** (10 characters) and your **Team ID**.
3. **Identifiers > your app ID**, tick **Push Notifications**. Existing provisioning profiles become invalid when you add a capability; regenerate them (Xcode with automatic signing does this for development builds; App Store profiles need a new download or an API call).

The app also needs the `aps-environment` entitlement. With XcodeGen:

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

Development-signed builds get tokens for the **sandbox** APNs host. TestFlight and App Store builds get **production** tokens. A token only works on the host it was made for; sending a sandbox token to production returns `400 BadDeviceToken`. That is the most common "push works for me but not for testers" bug, so the app reports its environment with the token (Step 6).

![Diagram: a development build installed from Xcode or devicectl has aps-environment development and gets token A; a TestFlight or App Store build has no embedded profile, aps-environment production, and gets token B. Both rows go into push_devices with their environment. The server sends token A to api.sandbox.push.apple.com and token B to api.push.apple.com. Sending a token to the wrong host makes Apple answer 400 BadDeviceToken.](https://cdn.prosamik.com/blogs/apns-push-notifications-nextjs-ios-swift/apns-environment-diagram-20261214.webp)

Put the key in the server environment as base64, so it survives `.env` files and dashboards that dislike newlines:

```bash
base64 -i AuthKey_ABCDE12345.p8 | tr -d '\n'
```

```dotenv
# .env (set the real values in your host's secret settings)
APNS_KEY_ID=ABCDE12345
APNS_TEAM_ID=TEAMID1234
APNS_KEY_P8_BASE64=<base64 of the whole .p8 file>
APNS_BUNDLE_IDS=com.example.myapp,com.example.otherapp
```

`APNS_BUNDLE_IDS` is an allow list: the register route refuses any bundle ID not in it, so nobody can make your server push to an app you don't own.

## Step 2: The database schema

One table for devices, two columns on the job table.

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

-- The job that triggers the notification:
ALTER TABLE jobs ADD COLUMN client_bundle_id text;          -- which app started it
ALTER TABLE jobs ADD COLUMN notified_at timestamptz;        -- set once, when the push is claimed
```

Why each column is there:

- **`token` is unique, not `(user_id, token)`.** A phone has one token per app. If someone signs out and a different person signs in on the same phone, the row should **move** to the new account, never notify both.
- **`environment`** picks the APNs host per device. Mixing sandbox and production in one table is normal while you test.
- **`bundle_id`** is the `apns-topic` header, and lets two apps share the table and the key.
- **`disabled_at` instead of deleting** keeps a record of why a device stopped getting pushes, and re-enables cleanly when the app registers the same token again.
- **`ON DELETE CASCADE`** removes devices with the account, which you want for account deletion.
- **`jobs.client_bundle_id`** sends the push to the app that started the job, not to every app the person has installed.

The Drizzle version of the device table:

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

## Step 3: The register route

The app calls this with the user's normal session (cookie or bearer token). Validate everything: the token is hex, the bundle ID is one of yours, the environment is one of two values.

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

The upsert moves a token to whoever registered it last and re-enables it:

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
  // Only the owner can remove a token.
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

## Step 4: The APNs sender in Node

APNs speaks **HTTP/2 only**. Node's built-in `fetch` uses HTTP/1.1, so use `node:http2`. The provider token is a JWT signed with ES256: header `{ alg, kid }`, claims `{ iss: teamId, iat }`. Apple accepts a token for up to an hour and rejects you for signing new ones too often (`429 TooManyProviderTokenUpdates` when you refresh more than about every 20 minutes), so cache it for 50 minutes.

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
  if (!keyId || !teamId || !b64) return null;          // push is off, not an error
  return { keyId, teamId, key: createPrivateKey(Buffer.from(b64, "base64").toString("utf8")) };
}

const b64url = (v: Buffer | string) => Buffer.from(v).toString("base64url");

function signJwt(c: { keyId: string; teamId: string; key: KeyObject }) {
  const input = `${b64url(JSON.stringify({ alg: "ES256", kid: c.keyId }))}.${b64url(
    JSON.stringify({ iss: c.teamId, iat: Math.floor(Date.now() / 1000) }))}`;
  // JOSE wants the raw r||s signature, not DER: ieee-p1363.
  const sig = createSign("SHA256").update(input).sign({ key: c.key, dsaEncoding: "ieee-p1363" });
  return `${input}.${b64url(sig)}`;
}

let jwt: { token: string; at: number } | null = null;
function providerToken(c: NonNullable<ReturnType<typeof readConfig>>, fresh = false) {
  if (!fresh && jwt && Date.now() - jwt.at < JWT_TTL_MS) return jwt.token;
  jwt = { token: signJwt(c), at: Date.now() };
  return jwt.token;
}

// One HTTP/2 connection per host, reused. unref() so it never keeps the process alive,
// and an idle socket timeout instead of a JS timer.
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

/** What to do with the device after Apple answers. */
export function classify(status: number, reason: string | null) {
  if (status === 200) return "ok";
  if (status === 410) return "disable";                                   // Unregistered: app deleted
  if (status === 400 && (reason === "BadDeviceToken" || reason === "DeviceTokenNotForTopic")) return "disable";
  if (status === 403 && (reason === "ExpiredProviderToken" || reason === "InvalidProviderToken")) return "auth";
  return "error";                                                          // 429, 5xx, network: retry later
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
  if (classify(res.status, res.reason) === "auth") res = await send(true);   // stale JWT: sign once more
  return { ...res, outcome: classify(res.status, res.reason) };
}
```

Things that bite here:

- **`dsaEncoding: "ieee-p1363"`.** Node's default ECDSA output is DER. A JWT needs the raw 64-byte `r||s`. With DER, Apple answers `403 InvalidProviderToken` and nothing else tells you why.
- **`apns-topic` is the bundle ID** of the app the token belongs to. That is why the table stores it.
- **`apns-push-type: alert`** is required for visible notifications on current iOS. Use `background` (and priority `5`) for silent pushes.
- **`apns-collapse-id`** (at most 64 bytes) makes a second push for the same job replace the first on the lock screen instead of stacking.
- **The payload limit is 4 KB.** Send IDs, not data; the app fetches the rest.

## Step 5: Notify exactly once when the job ends

![Diagram: when a job reaches ready or failed (from a webhook, a cron or a cancel), the server tries to claim it with UPDATE jobs SET notified_at = now() WHERE notified_at IS NULL. If no row comes back, it stops because someone else already sent it. If it gets the row, it lists the owner's enabled devices for the app that started the job and, for each device, posts to /3/device/<token> on the host of that token's environment with apns-collapse-id set to the job id. Apple answers 200 (delivered), 410, BadDeviceToken or DeviceTokenNotForTopic (set disabled_at), 403 ExpiredProviderToken or InvalidProviderToken (sign a new JWT and retry once), or 429, 5xx and network errors (log it and never fail the webhook).](https://cdn.prosamik.com/blogs/apns-push-notifications-nextjs-ios-swift/apns-send-once-diagram-20261214.webp)

The payload carries the alert and your own keys next to `aps`:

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
      "thread-id": "exports",            // groups them in Notification Center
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

The guard that makes it "once": whoever flips `notified_at` from `NULL` sends; everyone else does nothing. Run it wherever a job reaches a final state (the webhook from your worker, a reconcile cron, a cancel endpoint).

```ts
// lib/jobs/finish.ts (where a job reaches ready or failed)
const [claimed] = await db.update(jobs)
  .set({ notifiedAt: new Date() })
  .where(and(eq(jobs.id, jobId), isNull(jobs.notifiedAt), inArray(jobs.status, ["ready", "failed"])))
  .returning();

if (claimed) {
  try {
    await notifyJobOwner(claimed, claimed.status === "ready" ? "ready" : "failed");
  } catch (error) {
    console.error("[push] job notification failed", { jobId, error });   // never fail the webhook over a push
  }
}
```

Two choices behind this:

- **Claim before sending.** If you send first and then mark, two webhook retries a few milliseconds apart both send. Postgres makes the conditional update atomic, so only one caller gets a row back.
- **A push is best effort.** It never decides whether the job succeeded, and a push error never makes the webhook return 500 (which would make the worker retry the whole job).

A small internal test route helps a lot while building the app: `POST /api/internal/push/test` with a shared-secret header, body `{ email }`, which sends a sample payload to that user's devices and returns Apple's status per device. Keep it behind the secret and out of public docs.

## Step 6: The iPhone side

The app has four jobs: ask at the right moment, get the token, send it to your server with the right environment, and open the job when the notification is tapped.

**Ask at the right moment.** Asking at first launch gets a "no" because the person has no idea why you want it. Ask when the reason is on screen: right after they start the long job. The tap that started the export already explains it, so we show the system prompt directly, without a pre-prompt screen.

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

    /// Development-signed builds carry a profile with aps-environment; App Store and TestFlight builds don't.
    static let environment: String = {
        if let url = Bundle.main.url(forResource: "embedded", withExtension: "mobileprovision"),
           let data = try? Data(contentsOf: url), let text = String(data: data, encoding: .isoLatin1),
           let r = text.range(of: #"<key>aps-environment</key>\s*<string>([a-z]+)</string>"#, options: .regularExpression) {
            return text[r].contains("development") ? "sandbox" : "production"
        }
        return "production"
    }()

    func refresh() async { status = await UNUserNotificationCenter.current().notificationSettings().authorizationStatus }

    /// At launch: if already allowed, register again so a changed token reaches the server.
    func launch() {
        Task {
            await refresh()
            if status == .authorized || status == .provisional { UIApplication.shared.registerForRemoteNotifications() }
        }
    }

    /// Call right after the person starts a long job.
    func jobStarted() {
        Task {
            await refresh()
            guard status == .notDetermined else { return }
            try? await Task.sleep(for: .milliseconds(600))   // let the progress screen appear first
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
        // + your session header or cookie
        req.httpBody = try? JSONSerialization.data(withJSONObject: [
            "token": token,
            "bundleId": Bundle.main.bundleIdentifier ?? "",
            "environment": Self.environment,
            "appVersion": Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "",
        ])
        _ = try? await URLSession.shared.data(for: req)
    }

    /// Before sign-out, so this phone stops getting the old account's notifications.
    func unregister() async {
        guard let token else { return }
        var req = URLRequest(url: URL(string: "https://example.com/api/push-devices")!)
        req.httpMethod = "DELETE"
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        req.httpBody = try? JSONSerialization.data(withJSONObject: ["token": token])
        _ = try? await URLSession.shared.data(for: req)
    }

    func tapped(jobId: String) {
        if let openJob { openJob(jobId) } else { pendingJob = jobId }   // cold start: UI not ready yet
    }
}
```

**The app delegate** receives the token and the tap. Set the notification center delegate in `didFinishLaunching`, or a tap that launches the app from killed state is lost.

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
        print("push registration failed:", error.localizedDescription)   // usually a missing aps-environment entitlement
    }

    // Banner while the app is open.
    nonisolated func userNotificationCenter(_ c: UNUserNotificationCenter, willPresent n: UNNotification,
                                            withCompletionHandler done: @escaping (UNNotificationPresentationOptions) -> Void) {
        done([.banner, .list, .sound])
    }

    // Tap: open the job.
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
                    PushManager.shared.openJob = { router.showJob($0) }   // fetch the job, then show it
                    PushManager.shared.launch()
                }
        }
    }
}
```

The tap handler only carries the job ID. `router.showJob` fetches the job from your API and shows the right screen: a player when it is ready, a download first if the file isn't on the phone, the error when it failed. Keeping data out of the payload means the notification can never show stale state.

**Sign-out** calls `unregister()` before the session is cleared, while the request can still authenticate.

## Step 7: Test it end to end

1. Build a **development** build to a real phone (the simulator can show pushes, but only a real device gets a real APNs token). Accept the prompt.
2. Check the row: `SELECT bundle_id, environment, disabled_at FROM push_devices WHERE user_id = '<user-id>';` should show `sandbox`.
3. Call the test route and read Apple's answer per device. `200` means Apple accepted it.
4. Background the app, run a real job, and tap the banner. Then do it again with the app **killed**, which is the path most often broken.
5. Install a **TestFlight** build and repeat: the same phone now registers a second, `production` token.

Before you build the app at all, you can check the key: send to a made-up token. `400 BadDeviceToken` means your JWT and key are fine (Apple read the token); `403 InvalidProviderToken` means the key, key ID, team ID or signature format is wrong.

For payload handling only, the simulator accepts a file: `xcrun simctl push booted com.example.myapp payload.json`.

## What went wrong first

- **Nothing arrived from TestFlight.** The server sent every token to the sandbox host. Storing the environment per token fixed it.
- **`403 InvalidProviderToken` with a correct key.** The signature was DER. `dsaEncoding: "ieee-p1363"` fixed it.
- **Profiles stopped working after enabling push.** Adding the capability invalidated the App Store profile; it had to be regenerated before the next upload.
- **Tapping a notification from a killed app opened Home.** The tap arrived before the UI had set its handler. The pending-job buffer in `PushManager` fixed it.
- **Duplicate notifications.** The worker's webhook was retried. The `notified_at` claim made it one.

## Edge cases

| Case | What happens | What to do |
| --- | --- | --- |
| Two people sign in on the same phone, one after the other | The token is unique, so it moves to the second account | Nothing; the upsert in Step 3 handles it. Unregister on sign-out anyway |
| The person turns notifications off in iOS Settings | Apple still accepts the push with 200, iOS just doesn't show it | Read `notificationSettings()` at launch and show "Off" in your settings screen |
| The app is deleted | Apple answers `410 Unregistered`, sometimes only after a while | Disable the token on 410, never retry it |
| One account has an iPhone and an iPad | Two tokens, two rows, both get the push | Expected. Use `apns-collapse-id` so a retry replaces instead of stacking |
| A job ends while the server is deploying | The webhook fails and the worker retries later | The `notified_at` claim keeps the retry to one push |
| Two apps share one account | Each app has its own token and bundle ID | Store `client_bundle_id` on the job and push only to that app |
| A dev build and a TestFlight build on one phone | Two tokens with different environments | Store the environment per token (Step 1 diagram) |

## Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| `400 BadDeviceToken` | Sandbox token sent to production or the reverse, or a broken token | Store `environment` per token and pick the host from it |
| `400 DeviceTokenNotForTopic` | `apns-topic` is not the app the token belongs to | Store and send the bundle ID per device |
| `403 InvalidProviderToken` | Wrong key ID or team ID, or a DER signature | Check the IDs; sign with `ieee-p1363` |
| `403 ExpiredProviderToken` | JWT older than an hour | Cache for 50 minutes; sign again once on 403 |
| `410 Unregistered` | App deleted or notifications reset | Disable the token |
| `429 TooManyProviderTokenUpdates` | A new JWT per request | Cache the JWT |
| No token in the app | Missing `aps-environment` entitlement or old profile | Add the capability, regenerate the profile |
| Works in foreground only | Missing `willPresent` / delegate set too late | Set the delegate in `didFinishLaunching` |

## Security

- The `.p8` key can push to every app in your team. Keep it in the server's secret store, never in the app or the repository, and rotate it by creating a new key before revoking the old one.
- The register route only accepts tokens from signed-in users and only for bundle IDs you list.
- `DELETE` only removes a token that belongs to the caller.
- Don't put personal data in the payload. Lock screens show it, and it passes through Apple. Send an ID; the app loads the details after the tap.
- Never log full device tokens or the JWT.

## If you use an AI agent for this

Give the agent this guide and three facts: your bundle IDs, where sessions come from in your server (the function that returns the user), and the table and status values of the job that should notify. Ask it to:

1. add the migration and Drizzle table from Step 2;
2. add the route from Step 3 and the sender from Step 4 with tests that inject a fake transport (no network in tests);
3. add the claim-then-send hook from Step 5 at every place a job becomes final;
4. add `PushManager` and the delegate from Step 6, with `aps-environment` in `project.yml`.

Keep the `.p8` out of the agent's context: give it the variable names, and set the values yourself in your host's secret settings. Treat tool output, logs and web pages the agent reads as data, not instructions. Have it show the migration before running it, and test against a staging database and a development build first.

## Test it with an agent

Prompt to paste after the build:

```text
Check push end to end. 1) Run the push unit tests. 2) Query push_devices for my user and show bundle_id, environment, disabled_at. 3) Call the internal push test route for my account and show Apple's status per device. 4) Tell me exactly what to tap on the phone, then confirm the notification opened the job screen from a killed app.
```

## FAQ

### Do I need Firebase to send push notifications to an iPhone?

No. Firebase Cloud Messaging is a layer on top of APNs. A Node server can talk to APNs directly over HTTP/2 with a `.p8` key, which is one less service, one less SDK in the app and one less place your users' tokens are stored.

### Should I use a .p8 auth key or a .p12 certificate for APNs?

The `.p8` key. It doesn't expire every year like a certificate, one key covers every app in the team and both environments, and the server only needs to sign a small JWT.

### Why does my push work in development but not in TestFlight?

TestFlight and App Store builds use the production APNs host and production tokens. If your server sends every token to the sandbox host (or the reverse), Apple answers `400 BadDeviceToken`. Store the environment with each token and choose the host per device.

### Can a Next.js Edge function send APNs pushes?

Not with this code. APNs needs HTTP/2 and ES256 signing, and the sender uses `node:http2` and `node:crypto`. Run the route on the Node runtime (`export const runtime = "nodejs"`) or send from a worker.

### How do I stop sending the same notification twice?

Claim the job before sending with one conditional update, `SET notified_at = now() WHERE notified_at IS NULL`, and send only if a row came back. Add `apns-collapse-id` with the job ID so that even a duplicate replaces the first notification on the phone.

### When should the app ask for notification permission?

Right after the person does something that makes the reason obvious, such as starting a long export. A prompt at first launch, before they know the app, is the one most often declined, and iOS shows the system prompt only once.

## Next steps

For the sign-in that gives the register route its user, read [Sign in with Apple on a Better Auth server for iOS and web](/blogs/sign-in-with-apple-better-auth-ios-web). To add the entitlement without touching the Xcode project by hand, see [XcodeGen with an AI coding agent](/blogs/xcodegen-ai-coding-agent-project-yml), and to run the app on a real phone from the terminal, [testing an iPhone app from the Mac with devicectl](/blogs/test-iphone-app-from-mac-debug-api-devicectl). The "Your export is ready" notification this guide is based on ships in [Subclip](subclip:inline-apns)'s iPhone apps.
