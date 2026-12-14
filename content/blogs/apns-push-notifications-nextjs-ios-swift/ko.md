---
title: Next.js 서버에서 APNs로 iOS 푸시 알림 보내는 법 (Postgres 스키마, Node HTTP/2 발송기, Swift 코드)
seoTitle: Next.js에서 APNs로 iOS 푸시 알림 보내는 법: Node와 Swift 코드
description: Next.js 서버로 iPhone 앱에 APNs 푸시를 보내는 구조를 만들어요. Postgres에 디바이스 토큰 저장, .p8 키를 쓰는 Node HTTP/2 발송기, Swift 쪽 코드까지 전부 담았어요.
category: Apple App Store
publishedAt: 2026-12-14T21:30:00+05:30
updatedAt: 2026-12-14T21:30:00+05:30
order: 180
readTime: 16 min
primaryKeyword: apns push notifications nextjs
keywords: [apns node.js http2, apns p8 키 jwt, 서버에서 iPhone으로 푸시 알림 보내기, ios 푸시 알림 swift 튜토리얼, apns 디바이스 토큰 데이터베이스 설계, nextjs ios 푸시 알림, apns sandbox production 차이, baddevicetoken apns, aps-environment entitlement, apns-collapse-id]
related: [sign-in-with-apple-better-auth-ios-web, xcodegen-ai-coding-agent-project-yml, test-iphone-app-from-mac-debug-api-devicectl, launch-ios-app-app-store-connect-api-agent]
subclipBlurb: Subclip의 iPhone 앱이 바로 이 구성을 써요. 클라우드 내보내기가 끝나면 앱을 닫아 둔 상태여도 "Your export is ready"라고 알려 줘요.
rankizzBlurb: Rankizz는 iOS와 백엔드 가이드가 Google에서 상위에 노출되는지, AI 검색에 인용되는지 추적해요. 웹 앱, REST API, MCP 서버를 제공해요.
---

푸시 알림은 서로 맞물려야 하는 작은 시스템 세 개로 이뤄져요. 서버는 디바이스 토큰 목록을 갖고 있고, Apple 키로 수명이 짧은 토큰에 서명한 뒤 HTTP/2로 Apple과 통신해요. Apple은 그걸 휴대폰에 전달하고요. 앱은 권한을 요청하고, 자기 토큰을 서버로 보내고, 알림을 탭하면 맞는 화면을 열어요. 이 글을 따라 하면 세 가지가 모두 생겨요. 디바이스용 Postgres 테이블, 앱이 등록할 때 부르는 Next.js 라우트, 중간에 서드파티 푸시 서비스 없이 Apple Push Notification service(APNs)로 바로 보내는 Node 발송기, 그리고 iPhone용 Swift 코드예요.

Subclip의 iPhone 앱 두 개에서 "Your export is ready" 알림이 오는 것도 이 구성 덕분이에요. 영상 내보내기는 클라우드에서 1~2분 걸리고, 그동안 사용자는 앱을 떠나요. 내보내기가 끝나면 서버가 휴대폰으로 푸시를 보내고, 탭하면 완성된 영상이 열려요. 이 글은 이걸 예시로 삼아요. 바로 **오래 걸리는 백그라운드 작업이 끝났을 때 주인에게 알려 주는 것**이에요. 주문 발송, 리포트 완성, 메시지 도착에도 같은 패턴이 그대로 맞아요. 아래의 ID, 번들 이름, 도메인은 자리표시자예요.

![다이어그램: iPhone 앱이 권한을 요청하고 디바이스 토큰을 Next.js 서버로 보내요(1). 서버는 이를 Postgres의 push_devices 테이블에 upsert해요(2). 작업 워커가 내보내기, 리포트, 주문 처리를 끝내면 서버의 웹훅을 호출해요(3). 서버는 작업을 한 번만 선점하고, 주인의 디바이스 목록을 가져와 .p8 키로 만든 JWT로 서명한 HTTP/2 POST를 Apple APNs로 보내요(4). APNs가 "Your export is ready" 배너를 휴대폰에 전달하고, 탭하면 작업이 열려요(5).](https://cdn.prosamik.com/blogs/apns-push-notifications-nextjs-ios-swift/apns-architecture-diagram-20261214.webp)

## 빠른 답변

1. Apple Developer 계정에서 APNs **인증 키**(`.p8`)를 만들고, 앱 ID에서 **Push Notifications** capability를 켠 다음, 키 ID와 팀 ID를 적어 둬요.
2. `push_devices` 테이블(토큰, 사용자, 번들 ID, `sandbox` 또는 `production`, 비활성화 시각)을 추가하고 토큰에 유니크 인덱스를 걸어요.
3. 인증이 필요한 `POST /api/push-devices` 라우트를 추가해서 로그인한 사용자의 토큰을 upsert하고, 로그아웃용 `DELETE`도 만들어요.
4. 서버에서 `.p8` 키로 ES256 JWT에 서명하고(약 50분 캐시), payload를 **HTTP/2**로 `api.push.apple.com/3/device/<token>`(개발 빌드라면 `api.sandbox.push.apple.com`)에 `POST`해요. `apns-topic`에는 번들 ID를 넣어요.
5. 작업이 끝나면 데이터베이스에서 한 번만 선점(`notified_at IS NULL`)한 뒤 주인의 디바이스로 보내요. Apple이 `410`이나 `BadDeviceToken`을 돌려준 토큰은 비활성화해요.
6. 앱에서는 이유가 납득될 때 권한을 요청하고, `registerForRemoteNotifications()`를 호출하고, 16진수 토큰을 업로드하고, 탭은 `UNUserNotificationCenterDelegate`에서 처리해요.

## 전체 구조

서버가 가운데에서 모든 결정을 내려요. 어떤 토큰이 있는지, 누구 것인지, 토큰마다 어느 호스트를 쓰는지, 작업을 이미 알렸는지까지요. 앱은 자기 토큰을 알려 주고 탭에 반응할 뿐이고, Apple은 전달만 해요.

이 구조를 지탱하는 규칙은 세 가지예요.

- **진실은 서버가 갖는다.** 디바이스 테이블, 어떤 사용자가 어떤 토큰을 갖고 있는지, 작업을 이미 알렸는지는 모두 데이터베이스에 있어요. 앱은 자기 토큰만 알려 줘요.
- **작업 하나에 알림 하나.** 웹훅은 재시도되고 워커는 다시 실행돼요. 누가 보낼지는 조건부 업데이트 한 번(`notified_at IS NULL`)이 정해요.
- **죽은 토큰은 재시도하지 말고 비활성화한다.** 토큰이 사라지면 Apple이 알려 줘요. 귀 기울이지 않으면 발송이 조금씩 에러로 변해 가요.

## 실행 환경

| 항목 | 내용 |
| --- | --- |
| 서버 | Node 24 위의 Next.js 16 App Router, Docker 이미지로 배포 |
| 런타임 | Node 런타임 라우트(`node:http2`, `node:crypto`). Edge 런타임에서는 APNs로 보낼 수 없어요 |
| 데이터베이스 | Postgres와 Drizzle ORM(순수 SQL도 같이 보여 드려요) |
| 인증 | Better Auth 세션. 사용자 ID를 주는 세션 시스템이면 뭐든 돼요 |
| 앱 | iOS 18 이상용 SwiftUI 앱 두 개. XcodeGen으로 빌드하고 APNs 키 하나를 같이 써요 |
| 푸시 서비스 | 없음. 외부 서비스는 APNs뿐이고 Firebase도 안 써요 |

## 1단계: APNs 키 만들고 capability 켜기

[Certificates, Identifiers & Profiles](https://developer.apple.com/account/resources/authkeys/list)에서:

1. **Keys > +**를 누르고 **Apple Push Notifications service (APNs)**에 체크해요. 환경은 **Sandbox & Production**이 가장 간단하고, 키는 **팀 단위(team-scoped)**로 만들면 키 하나로 팀의 모든 앱을 커버할 수 있어요.
2. `.p8` 파일을 내려받아요. 다운로드는 **딱 한 번**만 되니 비밀번호처럼 보관하세요. **Key ID**(10자)와 **Team ID**도 적어 둬요.
3. **Identifiers > 내 앱 ID**에서 **Push Notifications**에 체크해요. capability를 추가하면 기존 프로비저닝 프로파일이 무효가 되니 다시 만들어야 해요(개발 빌드는 자동 서명을 켠 Xcode가 알아서 해 주고, App Store 프로파일은 다시 내려받거나 API를 호출해야 해요).

앱에는 `aps-environment` entitlement도 필요해요. XcodeGen이라면 이렇게 써요.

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

개발용으로 서명한 빌드는 **sandbox** APNs 호스트용 토큰을 받아요. TestFlight와 App Store 빌드는 **production** 토큰을 받고요. 토큰은 발급된 호스트에서만 통하고, sandbox 토큰을 production으로 보내면 `400 BadDeviceToken`이 와요. "내 폰에서는 되는데 테스터 폰에서는 안 돼요" 버그의 가장 흔한 원인이 이거라서, 앱이 토큰과 함께 환경도 보고하게 해요(6단계).

![다이어그램: Xcode나 devicectl로 설치한 개발 빌드는 aps-environment가 development이고 토큰 A를 받아요. TestFlight나 App Store 빌드는 내장 프로필이 없고 aps-environment가 production이며 토큰 B를 받아요. 두 행 모두 환경과 함께 push_devices에 들어가요. 서버는 토큰 A를 api.sandbox.push.apple.com으로, 토큰 B를 api.push.apple.com으로 보내요. 토큰을 엉뚱한 호스트로 보내면 Apple이 400 BadDeviceToken을 돌려줘요.](https://cdn.prosamik.com/blogs/apns-push-notifications-nextjs-ios-swift/apns-environment-diagram-20261214.webp)

키는 base64로 바꿔서 서버 환경 변수에 넣어요. 그래야 줄바꿈을 싫어하는 `.env` 파일이나 대시보드에서도 깨지지 않아요.

```bash
base64 -i AuthKey_ABCDE12345.p8 | tr -d '\n'
```

```dotenv
# .env (실제 값은 호스팅 서비스의 시크릿 설정에 넣어요)
APNS_KEY_ID=ABCDE12345
APNS_TEAM_ID=TEAMID1234
APNS_KEY_P8_BASE64=<base64 of the whole .p8 file>
APNS_BUNDLE_IDS=com.example.myapp,com.example.otherapp
```

`APNS_BUNDLE_IDS`는 허용 목록이에요. 여기에 없는 번들 ID는 등록 라우트가 거부하니까, 누구도 내 서버를 시켜서 내 것이 아닌 앱에 푸시를 보낼 수 없어요.

## 2단계: 데이터베이스 스키마

디바이스용 테이블 하나, 작업 테이블에 컬럼 두 개예요.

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

-- 알림을 일으키는 작업:
ALTER TABLE jobs ADD COLUMN client_bundle_id text;          -- 어느 앱이 시작했는지
ALTER TABLE jobs ADD COLUMN notified_at timestamptz;        -- 푸시를 선점할 때 한 번만 기록
```

컬럼마다 있는 이유는 이래요.

- **유니크는 `(user_id, token)`이 아니라 `token`.** 휴대폰에는 앱마다 토큰이 하나예요. 누가 로그아웃하고 같은 폰에서 다른 사람이 로그인하면, 행은 새 계정으로 **옮겨 가야** 하고 두 사람 모두에게 알림이 가면 안 돼요.
- **`environment`**로 디바이스마다 APNs 호스트를 골라요. 테스트하는 동안 한 테이블에 sandbox와 production이 섞이는 건 정상이에요.
- **`bundle_id`**는 `apns-topic` 헤더 값이고, 덕분에 앱 두 개가 테이블과 키를 같이 쓸 수 있어요.
- **삭제 대신 `disabled_at`**을 쓰면 디바이스가 왜 푸시를 못 받게 됐는지 기록이 남고, 앱이 같은 토큰을 다시 등록했을 때 깔끔하게 다시 활성화돼요.
- **`ON DELETE CASCADE`**로 계정과 함께 디바이스도 지워져요. 계정 삭제 때 원하는 동작이죠.
- **`jobs.client_bundle_id`**가 있으면 사용자가 설치한 모든 앱이 아니라, 작업을 시작한 앱에만 푸시를 보내요.

디바이스 테이블의 Drizzle 버전이에요.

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

## 3단계: 등록 라우트

앱은 사용자의 평소 세션(쿠키나 bearer 토큰)으로 이 라우트를 불러요. 토큰이 16진수인지, 번들 ID가 내 것인지, 환경이 두 값 중 하나인지, 전부 검증해요.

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

upsert는 토큰을 마지막으로 등록한 사람에게 옮기고 다시 활성화해요.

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
  // 토큰은 주인만 지울 수 있어요.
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

## 4단계: Node로 만드는 APNs 발송기

APNs는 **HTTP/2만** 써요. Node에 내장된 `fetch`는 HTTP/1.1이라서 `node:http2`를 써야 해요. 프로바이더 토큰은 ES256으로 서명한 JWT예요. 헤더는 `{ alg, kid }`, 클레임은 `{ iss: teamId, iat }`이고요. Apple은 토큰을 최대 한 시간까지 받아 주지만, 새 토큰을 너무 자주 서명하면 거부해요(대략 20분보다 자주 갱신하면 `429 TooManyProviderTokenUpdates`). 그래서 50분 동안 캐시해요.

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
  if (!keyId || !teamId || !b64) return null;          // 푸시가 꺼진 것뿐, 에러가 아님
  return { keyId, teamId, key: createPrivateKey(Buffer.from(b64, "base64").toString("utf8")) };
}

const b64url = (v: Buffer | string) => Buffer.from(v).toString("base64url");

function signJwt(c: { keyId: string; teamId: string; key: KeyObject }) {
  const input = `${b64url(JSON.stringify({ alg: "ES256", kid: c.keyId }))}.${b64url(
    JSON.stringify({ iss: c.teamId, iat: Math.floor(Date.now() / 1000) }))}`;
  // JOSE는 DER이 아니라 원시 r||s 서명을 원해요: ieee-p1363.
  const sig = createSign("SHA256").update(input).sign({ key: c.key, dsaEncoding: "ieee-p1363" });
  return `${input}.${b64url(sig)}`;
}

let jwt: { token: string; at: number } | null = null;
function providerToken(c: NonNullable<ReturnType<typeof readConfig>>, fresh = false) {
  if (!fresh && jwt && Date.now() - jwt.at < JWT_TTL_MS) return jwt.token;
  jwt = { token: signJwt(c), at: Date.now() };
  return jwt.token;
}

// 호스트마다 HTTP/2 연결 하나를 재사용해요. unref()로 프로세스를 붙잡아 두지 않게 하고,
// JS 타이머 대신 소켓 유휴 타임아웃으로 닫아요.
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

/** Apple이 답한 뒤 디바이스를 어떻게 처리할지. */
export function classify(status: number, reason: string | null) {
  if (status === 200) return "ok";
  if (status === 410) return "disable";                                   // Unregistered: 앱이 삭제됨
  if (status === 400 && (reason === "BadDeviceToken" || reason === "DeviceTokenNotForTopic")) return "disable";
  if (status === 403 && (reason === "ExpiredProviderToken" || reason === "InvalidProviderToken")) return "auth";
  return "error";                                                          // 429, 5xx, 네트워크: 나중에 재시도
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
  if (classify(res.status, res.reason) === "auth") res = await send(true);   // JWT가 낡음: 한 번만 다시 서명
  return { ...res, outcome: classify(res.status, res.reason) };
}
```

여기서 잘 걸리는 부분이에요.

- **`dsaEncoding: "ieee-p1363"`.** Node의 ECDSA는 기본으로 DER을 출력해요. JWT에는 원시 64바이트 `r||s`가 필요해요. DER로 보내면 Apple은 `403 InvalidProviderToken`만 돌려주고, 이유는 어디에도 안 나와요.
- **`apns-topic`은 토큰이 속한 앱의 번들 ID**예요. 테이블에 번들 ID를 저장하는 이유가 이거예요.
- **`apns-push-type: alert`**는 요즘 iOS에서 눈에 보이는 알림을 띄우려면 필수예요. 사일런트 푸시에는 `background`(우선순위 `5`)를 써요.
- **`apns-collapse-id`**(최대 64바이트)를 넣으면 같은 작업의 두 번째 푸시가 잠금 화면에 쌓이지 않고 첫 번째를 대체해요.
- **payload 한도는 4KB예요.** 데이터 말고 ID를 보내고, 나머지는 앱이 가져오게 해요.

## 5단계: 작업이 끝나면 딱 한 번만 알리기

![다이어그램: 작업이 ready나 failed가 되면(웹훅, cron, 취소 어디서든) 서버는 UPDATE jobs SET notified_at = now() WHERE notified_at IS NULL로 작업 선점을 시도해요. 돌아온 행이 없으면 이미 누군가 보낸 것이니 멈춰요. 행을 받으면 작업을 시작한 앱 기준으로 주인의 활성 디바이스 목록을 가져오고, 디바이스마다 그 토큰 환경의 호스트에 있는 /3/device/<token>으로 apns-collapse-id를 작업 ID로 설정해 POST해요. Apple의 응답은 200(전달됨), 410, BadDeviceToken, DeviceTokenNotForTopic(disabled_at 설정), 403 ExpiredProviderToken이나 InvalidProviderToken(새 JWT에 서명하고 한 번만 재시도), 429, 5xx, 네트워크 에러(로그만 남기고 웹훅은 절대 실패시키지 않음) 중 하나예요.](https://cdn.prosamik.com/blogs/apns-push-notifications-nextjs-ios-swift/apns-send-once-diagram-20261214.webp)

payload에는 알림 내용과, `aps` 옆에 둔 내 키가 들어가요.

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
      "thread-id": "exports",            // 알림 센터에서 한데 묶어 보여 줌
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

"한 번"을 보장하는 장치는 이거예요. `notified_at`을 `NULL`에서 바꾼 쪽만 보내고, 나머지는 아무것도 안 해요. 작업이 최종 상태에 도달하는 모든 곳(워커가 보내는 웹훅, 정합성 맞추는 cron, 취소 엔드포인트)에서 이걸 실행해요.

```ts
// lib/jobs/finish.ts (작업이 ready / failed가 되는 곳)
const [claimed] = await db.update(jobs)
  .set({ notifiedAt: new Date() })
  .where(and(eq(jobs.id, jobId), isNull(jobs.notifiedAt), inArray(jobs.status, ["ready", "failed"])))
  .returning();

if (claimed) {
  try {
    await notifyJobOwner(claimed, claimed.status === "ready" ? "ready" : "failed");
  } catch (error) {
    console.error("[push] job notification failed", { jobId, error });   // 푸시 때문에 웹훅을 실패시키지 않기
  }
}
```

여기에는 두 가지 선택이 깔려 있어요.

- **보내기 전에 선점한다.** 먼저 보내고 나중에 표시하면, 몇 밀리초 간격으로 들어온 웹훅 재시도 두 번이 둘 다 보내 버려요. Postgres의 조건부 업데이트는 원자적이라 행을 돌려받는 호출은 하나뿐이에요.
- **푸시는 최선을 다할 뿐이다.** 작업의 성공 여부를 푸시가 정하는 일은 없고, 푸시 에러 때문에 웹훅이 500을 돌려주는 일도 없어요(그러면 워커가 작업 전체를 재시도하니까요).

앱을 만드는 동안에는 작은 내부 테스트 라우트가 큰 도움이 돼요. 공유 시크릿 헤더를 붙인 `POST /api/internal/push/test`에 body는 `{ email }`이고, 그 사용자의 디바이스로 샘플 payload를 보낸 뒤 디바이스별 Apple 상태를 돌려줘요. 시크릿 뒤에 숨기고 공개 문서에는 넣지 마세요.

## 6단계: iPhone 쪽

앱이 할 일은 네 가지예요. 알맞은 때에 묻고, 토큰을 받고, 맞는 환경과 함께 서버로 보내고, 알림을 탭하면 작업을 여는 거예요.

**알맞은 때에 묻기.** 첫 실행 때 물으면 "허용 안 함"을 받기 쉬워요. 왜 필요한지 전혀 모르니까요. 이유가 화면에 보일 때, 즉 오래 걸리는 작업을 막 시작한 직후에 물어요. 내보내기를 시작한 그 탭이 이미 이유를 설명해 주니까, 사전 안내 화면 없이 바로 시스템 프롬프트를 띄워요.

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

    /// 개발용으로 서명한 빌드에는 aps-environment가 들어간 프로파일이 있고, App Store와 TestFlight 빌드에는 없어요.
    static let environment: String = {
        if let url = Bundle.main.url(forResource: "embedded", withExtension: "mobileprovision"),
           let data = try? Data(contentsOf: url), let text = String(data: data, encoding: .isoLatin1),
           let r = text.range(of: #"<key>aps-environment</key>\s*<string>([a-z]+)</string>"#, options: .regularExpression) {
            return text[r].contains("development") ? "sandbox" : "production"
        }
        return "production"
    }()

    func refresh() async { status = await UNUserNotificationCenter.current().notificationSettings().authorizationStatus }

    /// 실행 시: 이미 허용했다면 다시 등록해서 바뀐 토큰이 서버에 닿게 해요.
    func launch() {
        Task {
            await refresh()
            if status == .authorized || status == .provisional { UIApplication.shared.registerForRemoteNotifications() }
        }
    }

    /// 사용자가 오래 걸리는 작업을 시작한 직후에 불러요.
    func jobStarted() {
        Task {
            await refresh()
            guard status == .notDetermined else { return }
            try? await Task.sleep(for: .milliseconds(600))   // 진행 화면이 먼저 뜨게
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
        // + 내 세션 헤더나 쿠키
        req.httpBody = try? JSONSerialization.data(withJSONObject: [
            "token": token,
            "bundleId": Bundle.main.bundleIdentifier ?? "",
            "environment": Self.environment,
            "appVersion": Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "",
        ])
        _ = try? await URLSession.shared.data(for: req)
    }

    /// 로그아웃 전에 불러서, 이 폰이 이전 계정의 알림을 더 받지 않게 해요.
    func unregister() async {
        guard let token else { return }
        var req = URLRequest(url: URL(string: "https://example.com/api/push-devices")!)
        req.httpMethod = "DELETE"
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        req.httpBody = try? JSONSerialization.data(withJSONObject: ["token": token])
        _ = try? await URLSession.shared.data(for: req)
    }

    func tapped(jobId: String) {
        if let openJob { openJob(jobId) } else { pendingJob = jobId }   // 콜드 스타트: UI가 아직 준비 안 됨
    }
}
```

**앱 delegate**가 토큰과 탭을 받아요. 알림 센터 delegate는 `didFinishLaunching`에서 설정하세요. 안 그러면 종료된 상태에서 앱을 실행시킨 탭이 사라져요.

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
        print("push registration failed:", error.localizedDescription)   // 대개 aps-environment entitlement 누락
    }

    // 앱이 열려 있을 때의 배너.
    nonisolated func userNotificationCenter(_ c: UNUserNotificationCenter, willPresent n: UNNotification,
                                            withCompletionHandler done: @escaping (UNNotificationPresentationOptions) -> Void) {
        done([.banner, .list, .sound])
    }

    // 탭: 작업 열기.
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
                    PushManager.shared.openJob = { router.showJob($0) }   // 작업을 가져온 뒤 보여 줌
                    PushManager.shared.launch()
                }
        }
    }
}
```

탭 핸들러가 넘기는 건 작업 ID뿐이에요. `router.showJob`이 API에서 작업을 가져와 맞는 화면을 보여 줘요. 완성됐으면 플레이어, 파일이 폰에 없으면 먼저 다운로드, 실패했으면 에러 화면이에요. payload에 데이터를 넣지 않으니 알림이 오래된 상태를 보여 줄 일이 없어요.

**로그아웃**은 세션을 지우기 전, 요청이 아직 인증될 때 `unregister()`를 불러요.

## 7단계: 처음부터 끝까지 테스트하기

1. **개발** 빌드를 실제 폰에 설치해요(시뮬레이터도 푸시를 보여 줄 수는 있지만, 진짜 APNs 토큰은 실기기만 받아요). 프롬프트에서 허용해요.
2. 행을 확인해요. `SELECT bundle_id, environment, disabled_at FROM push_devices WHERE user_id = '<user-id>';`의 결과에 `sandbox`가 보여야 해요.
3. 테스트 라우트를 불러서 디바이스별 Apple 응답을 확인해요. `200`이면 Apple이 받아들인 거예요.
4. 앱을 백그라운드로 보내고 실제 작업을 돌린 뒤 배너를 탭해요. 그다음 앱을 **종료한** 상태로 한 번 더 해 봐요. 가장 자주 고장 나는 경로가 여기예요.
5. **TestFlight** 빌드를 설치하고 반복해요. 같은 폰이 이번에는 두 번째 토큰인 `production` 토큰을 등록해요.

앱을 만들기 전에도 키는 확인할 수 있어요. 아무렇게나 지어낸 토큰으로 보내 보세요. `400 BadDeviceToken`이 오면 JWT와 키는 문제없는 거예요(Apple이 토큰까지 읽었다는 뜻이니까요). `403 InvalidProviderToken`이 오면 키, 키 ID, 팀 ID, 서명 형식 중 하나가 틀린 거예요.

payload 처리만 확인하고 싶다면 시뮬레이터에 파일을 넘길 수 있어요: `xcrun simctl push booted com.example.myapp payload.json`.

## 처음에 막혔던 것들

- **TestFlight에서 아무것도 안 왔어요.** 서버가 모든 토큰을 sandbox 호스트로 보내고 있었어요. 토큰마다 환경을 저장해서 해결했어요.
- **키가 맞는데도 `403 InvalidProviderToken`.** 서명이 DER이었어요. `dsaEncoding: "ieee-p1363"`으로 해결했어요.
- **푸시를 켠 뒤 프로파일이 안 먹혔어요.** capability를 추가하면서 App Store 프로파일이 무효가 돼서, 다음 업로드 전에 다시 만들어야 했어요.
- **종료된 앱에서 알림을 탭하면 홈이 열렸어요.** UI가 핸들러를 설정하기 전에 탭이 도착했어요. `PushManager`의 대기 중 작업 버퍼로 해결했어요.
- **알림이 두 번 왔어요.** 워커의 웹훅이 재시도됐어요. `notified_at` 선점으로 한 번이 됐어요.

## 엣지 케이스

| 상황 | 어떻게 되나 | 대처 |
| --- | --- | --- |
| 두 사람이 같은 휴대폰에서 차례로 로그인 | 토큰이 유니크라서 두 번째 계정으로 옮겨져요 | 할 일 없어요. 3단계의 upsert가 처리해요. 그래도 로그아웃할 때는 등록을 해제해요 |
| 사용자가 iOS 설정에서 알림을 끔 | Apple은 여전히 200으로 푸시를 받지만, iOS가 보여 주지 않을 뿐이에요 | 실행할 때 `notificationSettings()`를 읽고 앱 설정 화면에 "꺼짐"으로 표시해요 |
| 앱이 삭제됨 | Apple이 `410 Unregistered`를 돌려줘요. 한참 뒤에야 그럴 때도 있어요 | 410이 오면 토큰을 비활성화하고 절대 재시도하지 마세요 |
| 한 계정에 iPhone과 iPad가 있음 | 토큰 두 개, 행 두 개, 둘 다 푸시를 받아요 | 정상이에요. `apns-collapse-id`를 써서 재시도가 쌓이지 않고 대체되게 해요 |
| 서버 배포 중에 작업이 끝남 | 웹훅이 실패하고 워커가 나중에 재시도해요 | `notified_at` 선점 덕분에 재시도해도 푸시는 한 번이에요 |
| 두 앱이 한 계정을 같이 씀 | 앱마다 토큰과 번들 ID가 따로 있어요 | 작업에 `client_bundle_id`를 저장하고 그 앱에만 푸시해요 |
| 한 휴대폰에 개발 빌드와 TestFlight 빌드가 같이 있음 | 환경이 다른 토큰이 두 개 생겨요 | 토큰마다 환경을 저장해요(1단계 다이어그램) |

## 문제 해결

| 증상 | 원인 | 해결 |
| --- | --- | --- |
| `400 BadDeviceToken` | sandbox 토큰을 production으로 보냈거나 그 반대, 또는 망가진 토큰 | 토큰마다 `environment`를 저장하고 그걸로 호스트 선택 |
| `400 DeviceTokenNotForTopic` | `apns-topic`이 토큰이 속한 앱이 아님 | 디바이스마다 번들 ID를 저장해서 보내기 |
| `403 InvalidProviderToken` | 키 ID나 팀 ID가 틀렸거나 DER 서명 | ID 확인, `ieee-p1363`으로 서명 |
| `403 ExpiredProviderToken` | JWT가 한 시간보다 오래됨 | 50분 캐시, 403이면 한 번 다시 서명 |
| `410 Unregistered` | 앱이 삭제됐거나 알림이 초기화됨 | 토큰 비활성화 |
| `429 TooManyProviderTokenUpdates` | 요청마다 새 JWT를 만듦 | JWT 캐시 |
| 앱에 토큰이 안 옴 | `aps-environment` entitlement 누락이나 오래된 프로파일 | capability 추가, 프로파일 재생성 |
| 포그라운드에서만 동작 | `willPresent` 누락이나 delegate를 너무 늦게 설정 | `didFinishLaunching`에서 delegate 설정 |

## 보안

- `.p8` 키는 팀의 모든 앱에 푸시를 보낼 수 있어요. 앱이나 저장소에는 절대 넣지 말고 서버의 시크릿 저장소에 두세요. 교체할 때는 새 키를 먼저 만든 다음 이전 키를 폐기해요.
- 등록 라우트는 로그인한 사용자의 토큰만, 그것도 목록에 있는 번들 ID만 받아요.
- `DELETE`는 호출한 사람의 토큰만 지워요.
- payload에 개인 정보를 넣지 마세요. 잠금 화면에 보이고 Apple을 거쳐 가요. ID를 보내고, 자세한 내용은 탭한 뒤 앱이 불러오게 해요.
- 전체 디바이스 토큰이나 JWT는 절대 로그에 남기지 마세요.

## AI 에이전트로 작업한다면

에이전트에게 이 가이드와 함께 세 가지를 알려 주세요. 번들 ID, 서버에서 세션을 어디서 가져오는지(사용자를 돌려주는 함수), 알림을 보낼 작업의 테이블과 상태 값이에요. 그리고 이렇게 요청해요.

1. 2단계의 마이그레이션과 Drizzle 테이블 추가하기
2. 3단계의 라우트와 4단계의 발송기 추가하기, 가짜 전송 계층을 주입하는 테스트도 함께(테스트에서는 네트워크를 쓰지 않아요)
3. 작업이 최종 상태가 되는 모든 곳에 5단계의 선점 후 발송 훅 추가하기
4. 6단계의 `PushManager`와 delegate 추가하기, `project.yml`에는 `aps-environment` 넣기

`.p8`은 에이전트의 컨텍스트에 넣지 마세요. 변수 이름만 알려 주고, 값은 호스팅 서비스의 시크릿 설정에 직접 넣어요. 에이전트가 읽는 도구 출력, 로그, 웹 페이지는 지시가 아니라 데이터로 다뤄요. 마이그레이션은 실행하기 전에 보여 달라고 하고, 먼저 스테이징 데이터베이스와 개발 빌드로 테스트해요.

## 에이전트로 테스트하기

빌드 후에 붙여 넣을 프롬프트예요.

```text
Check push end to end. 1) Run the push unit tests. 2) Query push_devices for my user and show bundle_id, environment, disabled_at. 3) Call the internal push test route for my account and show Apple's status per device. 4) Tell me exactly what to tap on the phone, then confirm the notification opened the job screen from a killed app.
```

## 자주 묻는 질문

### iPhone에 푸시 알림을 보내려면 Firebase가 필요한가요?

아니요. Firebase Cloud Messaging은 APNs 위에 얹은 계층이에요. Node 서버는 `.p8` 키로 HTTP/2를 써서 APNs와 직접 통신할 수 있어요. 서비스 하나, 앱의 SDK 하나, 사용자 토큰을 보관하는 곳 하나가 줄어들어요.

### APNs에는 .p8 인증 키와 .p12 인증서 중 무엇을 써야 하나요?

`.p8` 키예요. 인증서처럼 매년 만료되지 않고, 키 하나로 팀의 모든 앱과 두 환경을 다 커버하며, 서버는 작은 JWT 하나만 서명하면 돼요.

### 개발 빌드에서는 푸시가 오는데 TestFlight에서는 왜 안 오나요?

TestFlight와 App Store 빌드는 production APNs 호스트와 production 토큰을 써요. 서버가 모든 토큰을 sandbox 호스트로 보내면(또는 그 반대면) Apple은 `400 BadDeviceToken`을 돌려줘요. 토큰마다 환경을 저장하고 디바이스별로 호스트를 고르세요.

### Next.js Edge 함수에서 APNs 푸시를 보낼 수 있나요?

이 코드로는 안 돼요. APNs에는 HTTP/2와 ES256 서명이 필요하고, 발송기는 `node:http2`와 `node:crypto`를 써요. 라우트를 Node 런타임(`export const runtime = "nodejs"`)에서 돌리거나 워커에서 보내세요.

### 같은 알림을 두 번 보내지 않으려면 어떻게 하나요?

보내기 전에 조건부 업데이트 한 번으로 작업을 선점해요. `SET notified_at = now() WHERE notified_at IS NULL`을 실행하고, 행이 돌아왔을 때만 보내요. 여기에 작업 ID를 `apns-collapse-id`로 넣으면, 혹시 중복이 생겨도 폰에서는 첫 알림을 대체할 뿐이에요.

### 앱은 언제 알림 권한을 요청해야 하나요?

긴 내보내기를 시작하는 것처럼, 이유가 분명해지는 행동을 한 직후예요. 아직 앱을 잘 모르는 첫 실행 때 띄우는 프롬프트가 가장 많이 거절당하고, iOS는 시스템 프롬프트를 한 번만 보여 줘요.

## 다음 단계

등록 라우트에 사용자를 넘겨 주는 로그인은 [iOS와 웹을 위한 Better Auth 서버에서 Sign in with Apple 구현하기](/blogs/sign-in-with-apple-better-auth-ios-web)를 읽어 보세요. Xcode 프로젝트를 손으로 건드리지 않고 entitlement를 추가하려면 [AI 코딩 에이전트와 XcodeGen 쓰는 법](/blogs/xcodegen-ai-coding-agent-project-yml)을, 터미널에서 실제 폰으로 앱을 돌리려면 [devicectl로 Mac에서 iPhone 앱 테스트하기](/blogs/test-iphone-app-from-mac-debug-api-devicectl)를 보세요. 이 가이드의 바탕이 된 "Your export is ready" 알림은 [Subclip](subclip:inline-apns)의 iPhone 앱에 들어 있어요.
