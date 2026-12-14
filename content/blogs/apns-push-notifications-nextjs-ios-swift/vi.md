---
title: Gửi push notification iOS từ server Next.js qua APNs (schema Postgres, sender HTTP/2 bằng Node và code Swift)
seoTitle: Gửi push notification iOS từ Next.js qua APNs: hướng dẫn
description: Làm push APNs cho app iPhone trên server Next.js: lưu device token trong Postgres, sender HTTP/2 bằng Node với key .p8 và phần Swift, kèm code.
category: Apple App Store
publishedAt: 2026-12-14T21:30:00+05:30
updatedAt: 2026-12-14T21:30:00+05:30
order: 180
readTime: 16 min
primaryKeyword: apns push notifications nextjs
keywords: [apns node.js http2, apns p8 key jwt, gửi push notification từ server đến iphone, hướng dẫn push notification ios swift, apns device token database schema, nextjs push notification ios, apns sandbox vs production, baddevicetoken apns, aps-environment entitlement, apns-collapse-id]
related: [sign-in-with-apple-better-auth-ios-web, xcodegen-ai-coding-agent-project-yml, test-iphone-app-from-mac-debug-api-devicectl, launch-ios-app-app-store-connect-api-agent]
subclipBlurb: Các app iPhone của Subclip dùng đúng setup này để báo "Video của bạn đã xuất xong" khi một lần export trên cloud hoàn tất, kể cả khi app đang đóng.
rankizzBlurb: Rankizz theo dõi xem các bài hướng dẫn iOS và backend của bạn có lên top Google và được AI search trích dẫn không, có web app, REST API và MCP server.
---

Một push notification thật ra là ba hệ thống nhỏ phải khớp với nhau. Server của bạn giữ danh sách device token, ký một token ngắn hạn bằng key của Apple rồi nói chuyện với Apple qua HTTP/2. Apple giao thông báo tới điện thoại. App xin quyền, gửi token của nó lên server và mở đúng màn hình khi người dùng chạm vào thông báo. Đọc xong bài này bạn sẽ có đủ cả ba: một bảng Postgres cho thiết bị, một route Next.js để app đăng ký, một sender bằng Node cho Apple Push Notification service (APNs) không qua dịch vụ push bên thứ ba nào, và code Swift cho iPhone.

Đây là setup đứng sau thông báo "Video của bạn đã xuất xong" trong hai app iPhone của Subclip. Một lần export video chạy trên cloud mất một hai phút, người dùng thoát app, và khi export xong thì server bắn push về điện thoại của họ, chạm vào là mở ngay video đã xong. Mình dùng đúng ví dụ đó xuyên suốt bài: **một job chạy nền lâu, báo cho chủ của nó khi chạy xong**. Cùng pattern này dùng được cho đơn hàng đã gửi đi, báo cáo đã chạy xong hay tin nhắn mới đến. ID, tên bundle và domain bên dưới đều là placeholder.

![Sơ đồ: app iPhone xin quyền và gửi device token lên server Next.js (1), server upsert token vào bảng push_devices trong Postgres (2). Khi job worker làm xong một lần export, một báo cáo hay một đơn hàng, nó gọi webhook trên server (3). Server claim job đúng một lần, lấy danh sách thiết bị của chủ job rồi gửi một HTTP/2 POST ký bằng JWT từ key .p8 tới Apple APNs (4), APNs đưa banner "Video của bạn đã xuất xong" tới điện thoại; chạm vào là mở job (5).](https://cdn.prosamik.com/blogs/apns-push-notifications-nextjs-ios-swift/apns-architecture-diagram-20261214.webp)

## Trả lời nhanh

1. Trong tài khoản Apple Developer, tạo một **auth key** APNs (`.p8`), bật capability **Push Notifications** cho app ID, rồi ghi lại key ID và team ID.
2. Thêm bảng `push_devices` (token, user, bundle ID, `sandbox` hoặc `production`, thời điểm bị tắt) với unique index trên token.
3. Thêm route `POST /api/push-devices` có xác thực, upsert token cho user đang đăng nhập, và một `DELETE` cho lúc đăng xuất.
4. Trên server, ký JWT ES256 bằng key `.p8` (cache khoảng 50 phút) và `POST` payload qua **HTTP/2** tới `api.push.apple.com/3/device/<token>` (hoặc `api.sandbox.push.apple.com` cho bản build development), với `apns-topic` là bundle ID.
5. Khi job xong, claim nó đúng một lần trong database (`notified_at IS NULL`), rồi mới gửi tới các thiết bị của chủ job. Tắt những token mà Apple trả về `410` hoặc `BadDeviceToken`.
6. Trong app: xin quyền vào lúc hợp lý, gọi `registerForRemoteNotifications()`, upload token dạng hex và xử lý lúc chạm trong `UNUserNotificationCenterDelegate`.

## Kiến trúc

Server đứng ở giữa và nắm mọi quyết định: có những token nào, token nào thuộc về ai, mỗi token dùng host nào và job đã được thông báo chưa. App chỉ báo token của nó và phản ứng khi được chạm. Apple chỉ lo giao.

Ba quy tắc giữ mọi thứ chạy đúng:

- **Server là nguồn sự thật.** Bảng thiết bị, user nào sở hữu token nào, job đã được thông báo chưa: tất cả nằm trong database của bạn. App chỉ báo token của nó.
- **Một job, một thông báo.** Webhook sẽ retry, worker sẽ chạy lại. Một câu update có điều kiện (`notified_at IS NULL`) quyết định ai được gửi.
- **Token chết thì tắt, không retry.** Apple sẽ báo khi một token không còn nữa. Hãy nghe, không thì các lần gửi sẽ dần biến thành lỗi hết.

## Mình chạy trên gì

| Hạng mục | Giá trị |
| --- | --- |
| Server | Next.js 16 App Router trên Node 24, deploy dưới dạng Docker image |
| Runtime | Route chạy Node runtime (`node:http2`, `node:crypto`); Edge runtime không gửi được tới APNs |
| Database | Postgres với Drizzle ORM (có cả SQL thuần) |
| Auth | Session của Better Auth; hệ thống session nào cho bạn user ID là được |
| App | Hai app SwiftUI chạy iOS 18 trở lên, build bằng XcodeGen, dùng chung một APNs key |
| Dịch vụ push | Không có. APNs là dịch vụ bên ngoài duy nhất, không Firebase |

## Bước 1: tạo APNs key và bật capability

Trong [Certificates, Identifiers & Profiles](https://developer.apple.com/account/resources/authkeys/list):

1. **Keys > +**, tick **Apple Push Notifications service (APNs)**. Chọn môi trường (**Sandbox & Production** là đơn giản nhất) và key **team-scoped** để một key dùng được cho mọi app trong team.
2. Tải file `.p8` về. Bạn chỉ tải được **một lần**, nên cất nó như cất mật khẩu. Ghi lại **Key ID** (10 ký tự) và **Team ID** của bạn.
3. **Identifiers > app ID của bạn**, tick **Push Notifications**. Các provisioning profile đang có sẽ mất hiệu lực khi bạn thêm capability, nên phải tạo lại (Xcode với automatic signing tự làm việc này cho bản build development; profile App Store thì cần tải lại hoặc gọi API).

App cũng cần entitlement `aps-environment`. Với XcodeGen:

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

Bản build ký development nhận token cho host APNs **sandbox**. Bản build TestFlight và App Store nhận token **production**. Một token chỉ chạy trên đúng host đã tạo ra nó; gửi token sandbox lên production sẽ nhận về `400 BadDeviceToken`. Đây là lỗi kinh điển kiểu "push chạy trên máy mình mà tester không nhận được", nên app sẽ báo môi trường của nó kèm theo token (Bước 6).

![Sơ đồ: bản build development cài từ Xcode hoặc devicectl có aps-environment development và nhận token A; bản build TestFlight hoặc App Store không có profile nhúng, có aps-environment production và nhận token B. Cả hai dòng đều vào push_devices kèm môi trường của chúng. Server gửi token A tới api.sandbox.push.apple.com và token B tới api.push.apple.com. Gửi token tới sai host thì Apple trả về 400 BadDeviceToken.](https://cdn.prosamik.com/blogs/apns-push-notifications-nextjs-ios-swift/apns-environment-diagram-20261214.webp)

Đưa key vào môi trường của server dưới dạng base64, để nó sống sót qua file `.env` và mấy cái dashboard không ưa xuống dòng:

```bash
base64 -i AuthKey_ABCDE12345.p8 | tr -d '\n'
```

```dotenv
# .env (điền giá trị thật trong phần cài đặt secret của host)
APNS_KEY_ID=ABCDE12345
APNS_TEAM_ID=TEAMID1234
APNS_KEY_P8_BASE64=<base64 of the whole .p8 file>
APNS_BUNDLE_IDS=com.example.myapp,com.example.otherapp
```

`APNS_BUNDLE_IDS` là allow list: route đăng ký từ chối mọi bundle ID không có trong đó, nên không ai bắt server của bạn push tới một app không phải của bạn được.

## Bước 2: database schema

Một bảng cho thiết bị, thêm hai cột vào bảng job.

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

-- Job kích hoạt thông báo:
ALTER TABLE jobs ADD COLUMN client_bundle_id text;          -- app nào đã khởi chạy job
ALTER TABLE jobs ADD COLUMN notified_at timestamptz;        -- set một lần, khi push được claim
```

Vì sao có từng cột:

- **`token` là unique, không phải `(user_id, token)`.** Mỗi điện thoại có một token cho mỗi app. Nếu ai đó đăng xuất và người khác đăng nhập trên cùng điện thoại, dòng đó phải **chuyển** sang tài khoản mới, không bao giờ báo cho cả hai.
- **`environment`** chọn host APNs cho từng thiết bị. Lúc đang test mà bảng có cả sandbox lẫn production là chuyện bình thường.
- **`bundle_id`** là header `apns-topic`, và cho phép hai app dùng chung bảng và key.
- **`disabled_at` thay vì xóa** giữ lại dấu vết vì sao một thiết bị ngừng nhận push, và bật lại gọn gàng khi app đăng ký lại cùng token đó.
- **`ON DELETE CASCADE`** xóa thiết bị theo tài khoản, đúng thứ bạn cần khi người dùng xóa tài khoản.
- **`jobs.client_bundle_id`** gửi push tới đúng app đã khởi chạy job, chứ không phải mọi app người đó cài.

Bảng thiết bị viết bằng Drizzle:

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

## Bước 3: route đăng ký

App gọi route này bằng session bình thường của user (cookie hoặc bearer token). Validate hết: token là hex, bundle ID là một trong những cái của bạn, environment là một trong hai giá trị.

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

Câu upsert chuyển token sang người đăng ký sau cùng và bật lại nó:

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
  // Chỉ chủ sở hữu mới xóa được token.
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

## Bước 4: APNs sender bằng Node

APNs **chỉ nói HTTP/2**. `fetch` có sẵn của Node dùng HTTP/1.1, nên hãy dùng `node:http2`. Provider token là một JWT ký bằng ES256: header `{ alg, kid }`, claims `{ iss: teamId, iat }`. Apple chấp nhận một token tối đa một giờ và sẽ từ chối nếu bạn ký token mới quá thường xuyên (`429 TooManyProviderTokenUpdates` khi bạn làm mới nhiều hơn khoảng 20 phút một lần), nên cache nó 50 phút.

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
  if (!keyId || !teamId || !b64) return null;          // push đang tắt, không phải lỗi
  return { keyId, teamId, key: createPrivateKey(Buffer.from(b64, "base64").toString("utf8")) };
}

const b64url = (v: Buffer | string) => Buffer.from(v).toString("base64url");

function signJwt(c: { keyId: string; teamId: string; key: KeyObject }) {
  const input = `${b64url(JSON.stringify({ alg: "ES256", kid: c.keyId }))}.${b64url(
    JSON.stringify({ iss: c.teamId, iat: Math.floor(Date.now() / 1000) }))}`;
  // JOSE cần chữ ký thô r||s, không phải DER: ieee-p1363.
  const sig = createSign("SHA256").update(input).sign({ key: c.key, dsaEncoding: "ieee-p1363" });
  return `${input}.${b64url(sig)}`;
}

let jwt: { token: string; at: number } | null = null;
function providerToken(c: NonNullable<ReturnType<typeof readConfig>>, fresh = false) {
  if (!fresh && jwt && Date.now() - jwt.at < JWT_TTL_MS) return jwt.token;
  jwt = { token: signJwt(c), at: Date.now() };
  return jwt.token;
}

// Mỗi host một kết nối HTTP/2, dùng lại. unref() để nó không bao giờ giữ process sống,
// và dùng idle socket timeout thay vì timer JS.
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

/** Làm gì với thiết bị sau khi Apple trả lời. */
export function classify(status: number, reason: string | null) {
  if (status === 200) return "ok";
  if (status === 410) return "disable";                                   // Unregistered: app đã bị xóa
  if (status === 400 && (reason === "BadDeviceToken" || reason === "DeviceTokenNotForTopic")) return "disable";
  if (status === 403 && (reason === "ExpiredProviderToken" || reason === "InvalidProviderToken")) return "auth";
  return "error";                                                          // 429, 5xx, lỗi mạng: thử lại sau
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
  if (classify(res.status, res.reason) === "auth") res = await send(true);   // JWT cũ: ký lại một lần
  return { ...res, outcome: classify(res.status, res.reason) };
}
```

Mấy chỗ dễ vấp:

- **`dsaEncoding: "ieee-p1363"`.** Output ECDSA mặc định của Node là DER. JWT cần `r||s` thô 64 byte. Nếu dùng DER, Apple trả `403 InvalidProviderToken` và không có gì khác cho bạn biết lý do.
- **`apns-topic` là bundle ID** của app sở hữu token. Đó là lý do bảng phải lưu nó.
- **`apns-push-type: alert`** là bắt buộc cho thông báo hiển thị trên iOS hiện tại. Dùng `background` (và priority `5`) cho push im lặng.
- **`apns-collapse-id`** (tối đa 64 byte) làm push thứ hai của cùng một job thay thế push đầu tiên trên màn hình khóa, thay vì chồng lên nhau.
- **Payload giới hạn 4 KB.** Gửi ID, đừng gửi dữ liệu; app tự fetch phần còn lại.

## Bước 5: thông báo đúng một lần khi job xong

![Sơ đồ: khi một job chuyển sang ready hoặc failed (từ webhook, cron hay lệnh hủy), server thử claim nó bằng UPDATE jobs SET notified_at = now() WHERE notified_at IS NULL. Nếu không có dòng nào trả về, server dừng vì đã có nơi khác gửi rồi. Nếu nhận được dòng, server lấy các thiết bị đang bật của chủ job cho đúng app đã tạo job và, với từng thiết bị, POST tới /3/device/<token> trên host theo môi trường của token đó, với apns-collapse-id là id của job. Apple trả về 200 (đã giao), 410, BadDeviceToken hoặc DeviceTokenNotForTopic (điền disabled_at), 403 ExpiredProviderToken hoặc InvalidProviderToken (ký JWT mới và thử lại một lần), hoặc 429, 5xx và lỗi mạng (ghi log và không bao giờ làm webhook thất bại).](https://cdn.prosamik.com/blogs/apns-push-notifications-nextjs-ios-swift/apns-send-once-diagram-20261214.webp)

Payload mang phần alert và các key riêng của bạn đặt cạnh `aps`:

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
      "thread-id": "exports",            // gom nhóm chúng trong Trung tâm thông báo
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

Chốt chặn tạo nên chữ "một lần": ai đổi được `notified_at` từ `NULL` thì người đó gửi, những người còn lại không làm gì. Chạy đoạn này ở mọi chỗ một job đi tới trạng thái cuối (webhook từ worker, cron đối soát, endpoint hủy job).

```ts
// lib/jobs/finish.ts (chỗ job chuyển sang ready hoặc failed)
const [claimed] = await db.update(jobs)
  .set({ notifiedAt: new Date() })
  .where(and(eq(jobs.id, jobId), isNull(jobs.notifiedAt), inArray(jobs.status, ["ready", "failed"])))
  .returning();

if (claimed) {
  try {
    await notifyJobOwner(claimed, claimed.status === "ready" ? "ready" : "failed");
  } catch (error) {
    console.error("[push] job notification failed", { jobId, error });   // đừng bao giờ làm hỏng webhook vì một cái push
  }
}
```

Hai lựa chọn đằng sau:

- **Claim trước rồi mới gửi.** Nếu gửi trước rồi mới đánh dấu, hai lần retry webhook cách nhau vài mili giây sẽ cùng gửi. Postgres làm câu update có điều kiện thành atomic, nên chỉ một lời gọi nhận lại được dòng dữ liệu.
- **Push là best effort.** Nó không bao giờ quyết định job thành công hay không, và lỗi push không bao giờ khiến webhook trả 500 (vì như thế worker sẽ chạy lại cả job).

Một route test nội bộ nhỏ giúp ích rất nhiều khi đang làm app: `POST /api/internal/push/test` với header shared secret, body `{ email }`, gửi một payload mẫu tới các thiết bị của user đó và trả về status của Apple cho từng thiết bị. Giấu nó sau secret và đừng đưa vào tài liệu công khai.

## Bước 6: phía iPhone

App có bốn việc: xin quyền đúng lúc, lấy token, gửi token lên server kèm đúng môi trường, và mở job khi người dùng chạm vào thông báo.

**Xin quyền đúng lúc.** Hỏi ngay lần mở app đầu tiên thì sẽ ăn một cái "không", vì người dùng chẳng hiểu bạn cần quyền đó làm gì. Hãy hỏi khi lý do đang hiện trên màn hình: ngay sau khi họ bắt đầu job dài. Cú chạm bắt đầu export đã tự giải thích rồi, nên mình hiện luôn prompt của hệ thống, không cần màn hình giới thiệu trước.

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

    /// Bản build ký development có profile chứa aps-environment; bản App Store và TestFlight thì không.
    static let environment: String = {
        if let url = Bundle.main.url(forResource: "embedded", withExtension: "mobileprovision"),
           let data = try? Data(contentsOf: url), let text = String(data: data, encoding: .isoLatin1),
           let r = text.range(of: #"<key>aps-environment</key>\s*<string>([a-z]+)</string>"#, options: .regularExpression) {
            return text[r].contains("development") ? "sandbox" : "production"
        }
        return "production"
    }()

    func refresh() async { status = await UNUserNotificationCenter.current().notificationSettings().authorizationStatus }

    /// Lúc launch: nếu đã có quyền thì đăng ký lại, để token thay đổi được gửi lên server.
    func launch() {
        Task {
            await refresh()
            if status == .authorized || status == .provisional { UIApplication.shared.registerForRemoteNotifications() }
        }
    }

    /// Gọi ngay sau khi người dùng bắt đầu một job dài.
    func jobStarted() {
        Task {
            await refresh()
            guard status == .notDetermined else { return }
            try? await Task.sleep(for: .milliseconds(600))   // để màn hình tiến trình hiện ra trước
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
        // + header session hoặc cookie của bạn
        req.httpBody = try? JSONSerialization.data(withJSONObject: [
            "token": token,
            "bundleId": Bundle.main.bundleIdentifier ?? "",
            "environment": Self.environment,
            "appVersion": Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "",
        ])
        _ = try? await URLSession.shared.data(for: req)
    }

    /// Trước khi đăng xuất, để điện thoại này ngừng nhận thông báo của tài khoản cũ.
    func unregister() async {
        guard let token else { return }
        var req = URLRequest(url: URL(string: "https://example.com/api/push-devices")!)
        req.httpMethod = "DELETE"
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        req.httpBody = try? JSONSerialization.data(withJSONObject: ["token": token])
        _ = try? await URLSession.shared.data(for: req)
    }

    func tapped(jobId: String) {
        if let openJob { openJob(jobId) } else { pendingJob = jobId }   // cold start: UI chưa sẵn sàng
    }
}
```

**App delegate** nhận token và cú chạm. Gán delegate của notification center trong `didFinishLaunching`, không thì cú chạm mở app từ trạng thái đã bị tắt hẳn sẽ bị mất.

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
        print("push registration failed:", error.localizedDescription)   // thường là thiếu entitlement aps-environment
    }

    // Banner khi app đang mở.
    nonisolated func userNotificationCenter(_ c: UNUserNotificationCenter, willPresent n: UNNotification,
                                            withCompletionHandler done: @escaping (UNNotificationPresentationOptions) -> Void) {
        done([.banner, .list, .sound])
    }

    // Chạm: mở job.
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
                    PushManager.shared.openJob = { router.showJob($0) }   // fetch job rồi mới hiện
                    PushManager.shared.launch()
                }
        }
    }
}
```

Handler của cú chạm chỉ mang theo ID job. `router.showJob` fetch job từ API của bạn rồi hiện đúng màn hình: player khi job đã xong, tải file về trước nếu file chưa có trên điện thoại, hoặc thông báo lỗi khi job thất bại. Không nhét dữ liệu vào payload thì thông báo sẽ không bao giờ hiện trạng thái cũ.

**Đăng xuất** gọi `unregister()` trước khi xóa session, lúc request vẫn còn xác thực được.

## Bước 7: test từ đầu đến cuối

1. Cài bản build **development** lên điện thoại thật (simulator hiện được push, nhưng chỉ thiết bị thật mới nhận được token APNs thật). Đồng ý prompt.
2. Kiểm tra dòng dữ liệu: `SELECT bundle_id, environment, disabled_at FROM push_devices WHERE user_id = '<user-id>';` phải hiện `sandbox`.
3. Gọi route test và đọc câu trả lời của Apple cho từng thiết bị. `200` nghĩa là Apple đã nhận.
4. Cho app chạy nền, chạy một job thật rồi chạm vào banner. Sau đó làm lại lúc app đã bị **tắt hẳn**, đây là đường hay hỏng nhất.
5. Cài bản build **TestFlight** và làm lại: cùng điện thoại đó giờ đăng ký thêm một token thứ hai, loại `production`.

Trước cả khi build app, bạn đã kiểm tra được key: gửi tới một token bịa ra. `400 BadDeviceToken` nghĩa là JWT và key của bạn ổn (Apple đã đọc được token); `403 InvalidProviderToken` nghĩa là key, key ID, team ID hoặc định dạng chữ ký bị sai.

Nếu chỉ muốn test phần xử lý payload, simulator nhận một file: `xcrun simctl push booted com.example.myapp payload.json`.

## Những gì hỏng lúc đầu

- **TestFlight không nhận được gì.** Server gửi mọi token tới host sandbox. Lưu môi trường theo từng token là hết.
- **`403 InvalidProviderToken` dù key đúng.** Chữ ký đang là DER. `dsaEncoding: "ieee-p1363"` sửa được.
- **Profile ngừng chạy sau khi bật push.** Thêm capability làm profile App Store mất hiệu lực, phải tạo lại trước lần upload tiếp theo.
- **Chạm thông báo lúc app đã tắt hẳn thì lại mở màn hình Home.** Cú chạm tới trước khi UI kịp gán handler. Bộ đệm pending job trong `PushManager` sửa được.
- **Thông báo bị trùng.** Webhook của worker bị retry. Claim bằng `notified_at` làm nó còn một.

## Các trường hợp biên

| Trường hợp | Chuyện gì xảy ra | Nên làm gì |
| --- | --- | --- |
| Hai người lần lượt đăng nhập trên cùng một điện thoại | Token là duy nhất nên nó chuyển sang tài khoản thứ hai | Không cần làm gì; upsert ở Bước 3 lo việc này. Dù vậy vẫn nên gỡ token khi đăng xuất |
| Người dùng tắt thông báo trong Cài đặt iOS | Apple vẫn nhận push với 200, chỉ là iOS không hiện | Đọc `notificationSettings()` lúc mở app và hiện "Đang tắt" trong màn hình cài đặt của bạn |
| App bị xóa | Apple trả về `410 Unregistered`, đôi khi phải một lúc sau | Tắt token khi gặp 410, đừng bao giờ retry |
| Một tài khoản có cả iPhone và iPad | Hai token, hai dòng, cả hai đều nhận push | Đúng như mong đợi. Dùng `apns-collapse-id` để lần retry thay thế thông báo cũ thay vì chồng lên |
| Job xong đúng lúc server đang deploy | Webhook lỗi và worker retry sau | Claim bằng `notified_at` giữ cho lần retry chỉ ra một push |
| Hai app dùng chung một tài khoản | Mỗi app có token và bundle ID riêng | Lưu `client_bundle_id` trên job và chỉ push tới app đó |
| Bản build dev và bản TestFlight trên cùng một điện thoại | Hai token với hai môi trường khác nhau | Lưu môi trường theo từng token (sơ đồ ở Bước 1) |

## Xử lý sự cố

| Triệu chứng | Nguyên nhân | Cách sửa |
| --- | --- | --- |
| `400 BadDeviceToken` | Token sandbox gửi lên production hoặc ngược lại, hoặc token hỏng | Lưu `environment` theo từng token và chọn host theo nó |
| `400 DeviceTokenNotForTopic` | `apns-topic` không phải app sở hữu token | Lưu và gửi bundle ID theo từng thiết bị |
| `403 InvalidProviderToken` | Sai key ID hoặc team ID, hoặc chữ ký DER | Kiểm tra các ID; ký với `ieee-p1363` |
| `403 ExpiredProviderToken` | JWT cũ hơn một giờ | Cache 50 phút; gặp 403 thì ký lại một lần |
| `410 Unregistered` | App đã bị xóa hoặc thông báo bị reset | Tắt token |
| `429 TooManyProviderTokenUpdates` | Mỗi request một JWT mới | Cache JWT |
| App không có token | Thiếu entitlement `aps-environment` hoặc profile cũ | Thêm capability, tạo lại profile |
| Chỉ chạy khi app ở foreground | Thiếu `willPresent` hoặc gán delegate quá muộn | Gán delegate trong `didFinishLaunching` |

## Bảo mật

- Key `.p8` push được tới mọi app trong team của bạn. Cất nó trong kho secret của server, không bao giờ để trong app hay repository, và khi xoay vòng thì tạo key mới trước rồi mới thu hồi key cũ.
- Route đăng ký chỉ nhận token từ user đã đăng nhập và chỉ cho các bundle ID bạn liệt kê.
- `DELETE` chỉ xóa token thuộc về người gọi.
- Đừng đưa dữ liệu cá nhân vào payload. Màn hình khóa sẽ hiện nó, và nó đi qua Apple. Gửi ID thôi; app tải chi tiết sau khi người dùng chạm.
- Đừng bao giờ log nguyên device token hay JWT.

## Nếu bạn dùng AI agent cho việc này

Đưa agent bài hướng dẫn này kèm ba thông tin: các bundle ID của bạn, session trên server lấy từ đâu (hàm trả về user), và bảng cùng các giá trị status của job cần thông báo. Nhờ nó:

1. thêm migration và bảng Drizzle ở Bước 2;
2. thêm route ở Bước 3 và sender ở Bước 4, kèm test inject một transport giả (không gọi mạng trong test);
3. thêm hook claim rồi mới gửi ở Bước 5 vào mọi chỗ job chuyển sang trạng thái cuối;
4. thêm `PushManager` và delegate ở Bước 6, với `aps-environment` trong `project.yml`.

Đừng để file `.p8` lọt vào context của agent: chỉ đưa nó tên biến, còn giá trị thì bạn tự điền trong phần cài đặt secret của host. Coi output của tool, log và trang web mà agent đọc là dữ liệu, không phải chỉ dẫn. Bắt nó cho bạn xem migration trước khi chạy, và test trên database staging cùng một bản build development trước.

## Test bằng agent

Prompt để dán sau khi build:

```text
Check push end to end. 1) Run the push unit tests. 2) Query push_devices for my user and show bundle_id, environment, disabled_at. 3) Call the internal push test route for my account and show Apple's status per device. 4) Tell me exactly what to tap on the phone, then confirm the notification opened the job screen from a killed app.
```

## Câu hỏi thường gặp

### Có cần Firebase để gửi push notification tới iPhone không?

Không. Firebase Cloud Messaging chỉ là một lớp nằm trên APNs. Server Node nói chuyện thẳng với APNs qua HTTP/2 bằng key `.p8` được, nghĩa là bớt một dịch vụ, bớt một SDK trong app và bớt một nơi lưu token của người dùng.

### Nên dùng auth key .p8 hay certificate .p12 cho APNs?

Key `.p8`. Nó không hết hạn mỗi năm như certificate, một key dùng cho mọi app trong team và cả hai môi trường, và server chỉ cần ký một JWT nhỏ.

### Vì sao push chạy ở bản development mà không chạy trên TestFlight?

Bản build TestFlight và App Store dùng host APNs production và token production. Nếu server gửi mọi token tới host sandbox (hoặc ngược lại), Apple sẽ trả `400 BadDeviceToken`. Lưu môi trường kèm từng token và chọn host theo từng thiết bị.

### Edge function của Next.js có gửi push qua APNs được không?

Với code này thì không. APNs cần HTTP/2 và chữ ký ES256, còn sender dùng `node:http2` và `node:crypto`. Chạy route trên Node runtime (`export const runtime = "nodejs"`) hoặc gửi từ một worker.

### Làm sao để không gửi trùng một thông báo hai lần?

Claim job trước khi gửi bằng một câu update có điều kiện, `SET notified_at = now() WHERE notified_at IS NULL`, và chỉ gửi nếu có dòng trả về. Thêm `apns-collapse-id` bằng ID của job để kể cả khi bị trùng thì thông báo sau cũng thay thế thông báo đầu trên điện thoại.

### Khi nào app nên xin quyền gửi thông báo?

Ngay sau khi người dùng làm một việc khiến lý do trở nên rõ ràng, ví dụ bắt đầu một lần export dài. Prompt ở lần mở app đầu tiên, khi họ còn chưa biết app làm gì, là cái bị từ chối nhiều nhất, và iOS chỉ hiện prompt hệ thống đúng một lần.

## Bước tiếp theo

Về phần đăng nhập cung cấp user cho route đăng ký, đọc [Sign in with Apple trên server Better Auth cho iOS và web](/blogs/sign-in-with-apple-better-auth-ios-web). Để thêm entitlement mà không phải đụng tay vào project Xcode, xem [XcodeGen với AI coding agent](/blogs/xcodegen-ai-coding-agent-project-yml), còn để chạy app trên điện thoại thật từ terminal thì có [test app iPhone từ Mac với devicectl](/blogs/test-iphone-app-from-mac-debug-api-devicectl). Thông báo "Video của bạn đã xuất xong" mà bài này dựa vào đang có trong các app iPhone của [Subclip](subclip:inline-apns).
