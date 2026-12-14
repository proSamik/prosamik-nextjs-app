---
title: 如何从 Next.js 服务器通过 APNs 发送 iOS 推送通知（Postgres 表结构、Node HTTP/2 发送端与 Swift 代码）
seoTitle: 如何用 Next.js 通过 APNs 发送 iOS 推送通知：Node 与 Swift
description: 在 Next.js 服务器上为 iPhone 应用搭建 APNs 推送：设备 token 存进 Postgres，用 .p8 密钥写 Node HTTP/2 发送端，再配好 Swift 端，附完整代码。
category: Apple App Store
publishedAt: 2026-12-14T21:30:00+05:30
updatedAt: 2026-12-14T21:30:00+05:30
order: 180
readTime: 16 min
primaryKeyword: apns push notifications nextjs
keywords: [apns node.js http2, apns p8 密钥 jwt, 服务器给 iPhone 发推送通知, ios 推送通知 swift 教程, apns 设备 token 数据库设计, nextjs ios 推送通知, apns sandbox 和 production 区别, baddevicetoken apns, aps-environment entitlement, apns-collapse-id]
related: [sign-in-with-apple-better-auth-ios-web, xcodegen-ai-coding-agent-project-yml, test-iphone-app-from-mac-debug-api-devicectl, launch-ios-app-app-store-connect-api-agent]
subclipBlurb: Subclip 的 iPhone 应用用的正是这套方案：云端导出完成后，就算应用已经关掉，也会提醒你“Your export is ready”。
rankizzBlurb: Rankizz 帮你追踪 iOS 和后端教程在 Google 的排名，以及是否被 AI 搜索引用，提供网页端、REST API 和 MCP 服务器。
---

一条推送通知，背后是三个必须互相配合的小系统。你的服务器保存设备 token 列表，用 Apple 的密钥签一个短期有效的 token，再通过 HTTP/2 和 Apple 通信；Apple 把通知送到手机；应用请求权限，把自己的 token 发给你的服务器，并在用户点开通知时打开正确的页面。读完这篇，这三部分你都会有：一张存设备的 Postgres 表，一个供应用注册的 Next.js 路由，一个直连 Apple Push Notification service（APNs）、中间不经过任何第三方推送服务的 Node 发送端，以及 iPhone 端的 Swift 代码。

Subclip 两款 iPhone 应用里那条“Your export is ready”通知，用的就是这套方案。视频导出在云端要跑一两分钟，用户中途会离开应用；导出完成时，服务器给手机发推送，点一下就能打开做好的视频。下面就以它为例：**一个耗时的后台任务，在结束时通知它的发起人**。订单发货、报表生成完毕、收到新消息，都是同一个模式。文中的 ID、bundle 名称和域名均为占位符。

![示意图：iPhone 应用请求通知权限，并把设备 token 发给 Next.js 服务器（1），服务器把它 upsert 进 Postgres 的 push_devices 表（2）。任务 worker 完成导出、报表或订单后，调用服务器上的 webhook（3）。服务器只抢占一次这个任务，列出发起人的设备，用 .p8 密钥签出的 JWT 通过 HTTP/2 POST 发给 Apple APNs（4），APNs 把“Your export is ready”横幅送到手机上，点一下就打开这个任务（5）。](https://cdn.prosamik.com/blogs/apns-push-notifications-nextjs-ios-swift/apns-architecture-diagram-20261214.webp)

## 快速回答

1. 在 Apple Developer 账号里创建一个 APNs **认证密钥**（`.p8`），为 App ID 打开 **Push Notifications** capability，记下密钥 ID 和团队 ID。
2. 添加一张 `push_devices` 表（token、用户、bundle ID、`sandbox` 或 `production`、停用时间），并在 token 上建唯一索引。
3. 添加一个需要登录的 `POST /api/push-devices` 路由，为当前登录用户 upsert token，再加一个退出登录时用的 `DELETE`。
4. 在服务器上用 `.p8` 密钥签一个 ES256 JWT（缓存约 50 分钟），通过 **HTTP/2** 把 payload `POST` 到 `api.push.apple.com/3/device/<token>`（开发版构建用 `api.sandbox.push.apple.com`），`apns-topic` 设为 bundle ID。
5. 任务结束时，先在数据库里抢占一次（`notified_at IS NULL`），再发给任务发起人的设备。Apple 返回 `410` 或 `BadDeviceToken` 的 token 一律停用。
6. 在应用里：在合适的时机请求权限，调用 `registerForRemoteNotifications()`，上传十六进制 token，并在 `UNUserNotificationCenterDelegate` 里处理点击。

## 整体架构

服务器位于中间，所有决定都由它来做：有哪些 token、各属于谁、每个 token 走哪个主机、某个任务是否已经通知过。应用只负责上报 token、响应点击；Apple 只负责投递。

整套方案靠三条规则撑起来：

- **服务器说了算。** 设备表、哪个用户拥有哪个 token、某个任务是否已经通知过，全都存在你的数据库里。应用只负责上报自己的 token。
- **一个任务，一条通知。** webhook 会重试，worker 会重跑。由一次条件更新（`notified_at IS NULL`）决定谁来发。
- **失效的 token 直接停用，不要重试。** token 失效时 Apple 会告诉你。不理会的话，你的推送会慢慢变成一堆报错。

## 我的运行环境

| 项目 | 内容 |
| --- | --- |
| 服务器 | Next.js 16 App Router，跑在 Node 24 上，以 Docker 镜像部署 |
| 运行时 | Node 运行时路由（`node:http2`、`node:crypto`）；Edge 运行时发不了 APNs |
| 数据库 | Postgres 加 Drizzle ORM（文中也给出纯 SQL 写法） |
| 认证 | Better Auth 的 session；任何能拿到用户 ID 的 session 方案都行 |
| 应用 | 两个 SwiftUI 应用，支持 iOS 18 及以上，用 XcodeGen 构建，共用一个 APNs 密钥 |
| 推送服务 | 无。唯一的外部服务是 APNs，不用 Firebase |

## 第 1 步：创建 APNs 密钥并打开 capability

在 [Certificates, Identifiers & Profiles](https://developer.apple.com/account/resources/authkeys/list) 里：

1. **Keys > +**，勾选 **Apple Push Notifications service (APNs)**。环境选 **Sandbox & Production** 最省事，密钥选 **团队级（team-scoped）**，这样一个密钥就能服务团队里的所有应用。
2. 下载 `.p8` 文件。它**只能下载一次**，请像对待密码一样保管。记下 **Key ID**（10 个字符）和你的 **Team ID**。
3. **Identifiers > 你的 App ID**，勾选 **Push Notifications**。添加 capability 后，已有的描述文件会失效，需要重新生成（开发版构建由开启自动签名的 Xcode 处理；App Store 描述文件需要重新下载或调用 API）。

应用还需要 `aps-environment` entitlement。用 XcodeGen 的话：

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

开发签名的构建拿到的是 **sandbox** APNs 主机的 token，TestFlight 和 App Store 构建拿到的是 **production** token。token 只能在签发它的主机上用，把 sandbox token 发到 production 会返回 `400 BadDeviceToken`。“我自己能收到推送，测试人员却收不到”，最常见的原因就是这个，所以应用会把环境和 token 一起上报（第 6 步）。

![示意图：通过 Xcode 或 devicectl 安装的开发版构建，aps-environment 为 development，拿到 token A；TestFlight 或 App Store 构建没有内嵌描述文件，aps-environment 为 production，拿到 token B。两行记录连同各自的环境一起存进 push_devices。服务器把 token A 发到 api.sandbox.push.apple.com，把 token B 发到 api.push.apple.com。token 发错主机，Apple 会返回 400 BadDeviceToken。](https://cdn.prosamik.com/blogs/apns-push-notifications-nextjs-ios-swift/apns-environment-diagram-20261214.webp)

把密钥转成 base64 放进服务器环境变量，这样在不喜欢换行的 `.env` 文件和控制台里也不会出问题：

```bash
base64 -i AuthKey_ABCDE12345.p8 | tr -d '\n'
```

```dotenv
# .env（真实值请在托管平台的密钥设置里填写）
APNS_KEY_ID=ABCDE12345
APNS_TEAM_ID=TEAMID1234
APNS_KEY_P8_BASE64=<base64 of the whole .p8 file>
APNS_BUNDLE_IDS=com.example.myapp,com.example.otherapp
```

`APNS_BUNDLE_IDS` 是白名单：不在名单里的 bundle ID，注册路由一律拒绝，这样谁也没法让你的服务器给不属于你的应用发推送。

## 第 2 步：数据库表结构

一张设备表，再给任务表加两列。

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

-- 触发通知的任务：
ALTER TABLE jobs ADD COLUMN client_bundle_id text;          -- 由哪个应用发起
ALTER TABLE jobs ADD COLUMN notified_at timestamptz;        -- 抢占推送时写入，只写一次
```

每一列存在的理由：

- **唯一的是 `token`，而不是 `(user_id, token)`。** 一部手机上每个应用只有一个 token。如果有人退出登录，另一个人在同一部手机上登录，这一行应该**转移**到新账号，而不是两个人都收到通知。
- **`environment`** 决定每台设备用哪个 APNs 主机。测试期间，同一张表里混着 sandbox 和 production 很正常。
- **`bundle_id`** 就是 `apns-topic` 请求头的值，也让两个应用可以共用这张表和这个密钥。
- **用 `disabled_at` 而不是直接删除**，可以留下设备为什么收不到推送的记录；应用再次注册同一个 token 时，也能干净地重新启用。
- **`ON DELETE CASCADE`** 让设备随账号一起删除，注销账号时正需要这样。
- **`jobs.client_bundle_id`** 让推送只发给发起任务的那个应用，而不是用户装的每个应用。

设备表的 Drizzle 写法：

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

## 第 3 步：注册路由

应用用用户平时的 session（cookie 或 bearer token）调用这个路由。所有输入都要校验：token 是十六进制，bundle ID 是你自己的，环境只能是两个值之一。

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

upsert 会把 token 转给最后注册它的人，并重新启用：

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
  // 只有 token 的主人才能删除它。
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

## 第 4 步：用 Node 写 APNs 发送端

APNs **只支持 HTTP/2**。Node 内置的 `fetch` 走的是 HTTP/1.1，所以要用 `node:http2`。provider token 是用 ES256 签名的 JWT：header 是 `{ alg, kid }`，claims 是 `{ iss: teamId, iat }`。Apple 接受的 token 最长有效一小时，签新 token 太频繁会被拒（刷新间隔短于大约 20 分钟时返回 `429 TooManyProviderTokenUpdates`），所以缓存 50 分钟。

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
  if (!keyId || !teamId || !b64) return null;          // 只是没开推送，不算错误
  return { keyId, teamId, key: createPrivateKey(Buffer.from(b64, "base64").toString("utf8")) };
}

const b64url = (v: Buffer | string) => Buffer.from(v).toString("base64url");

function signJwt(c: { keyId: string; teamId: string; key: KeyObject }) {
  const input = `${b64url(JSON.stringify({ alg: "ES256", kid: c.keyId }))}.${b64url(
    JSON.stringify({ iss: c.teamId, iat: Math.floor(Date.now() / 1000) }))}`;
  // JOSE 要的是原始 r||s 签名，不是 DER，所以用 ieee-p1363。
  const sig = createSign("SHA256").update(input).sign({ key: c.key, dsaEncoding: "ieee-p1363" });
  return `${input}.${b64url(sig)}`;
}

let jwt: { token: string; at: number } | null = null;
function providerToken(c: NonNullable<ReturnType<typeof readConfig>>, fresh = false) {
  if (!fresh && jwt && Date.now() - jwt.at < JWT_TTL_MS) return jwt.token;
  jwt = { token: signJwt(c), at: Date.now() };
  return jwt.token;
}

// 每个主机复用一条 HTTP/2 连接。unref() 保证它不会让进程一直挂着，
// 用 socket 空闲超时来关闭，而不是 JS 定时器。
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

/** Apple 回复之后，这台设备该怎么处理。 */
export function classify(status: number, reason: string | null) {
  if (status === 200) return "ok";
  if (status === 410) return "disable";                                   // Unregistered：应用已删除
  if (status === 400 && (reason === "BadDeviceToken" || reason === "DeviceTokenNotForTopic")) return "disable";
  if (status === 403 && (reason === "ExpiredProviderToken" || reason === "InvalidProviderToken")) return "auth";
  return "error";                                                          // 429、5xx、网络问题：稍后重试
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
  if (classify(res.status, res.reason) === "auth") res = await send(true);   // JWT 过期：再签一次
  return { ...res, outcome: classify(res.status, res.reason) };
}
```

这里容易踩的坑：

- **`dsaEncoding: "ieee-p1363"`。** Node 的 ECDSA 默认输出 DER，而 JWT 需要原始的 64 字节 `r||s`。用 DER 的话，Apple 只会回 `403 InvalidProviderToken`，别的地方不会告诉你原因。
- **`apns-topic` 是 token 所属应用的 bundle ID。** 这就是表里要存它的原因。
- **`apns-push-type: alert`** 在当前 iOS 上显示可见通知时是必填的。静默推送用 `background`（优先级 `5`）。
- **`apns-collapse-id`**（最多 64 字节）能让同一任务的第二条推送在锁屏上替换第一条，而不是叠在一起。
- **payload 上限是 4 KB。** 发 ID，不发数据，其余的让应用自己去拉。

## 第 5 步：任务结束时只通知一次

![示意图：任务变成 ready 或 failed 时（来自 webhook、cron 或取消操作），服务器尝试用 UPDATE jobs SET notified_at = now() WHERE notified_at IS NULL 抢占它。如果没有返回行，说明别人已经发过，就此停止。如果拿到了这一行，就列出发起人在启动该任务的应用上已启用的设备，并对每台设备，向该 token 所属环境的主机上的 /3/device/<token> 发 POST，apns-collapse-id 设为任务 ID。Apple 的回应有四类：200（已送达）；410、BadDeviceToken 或 DeviceTokenNotForTopic（写入 disabled_at）；403 ExpiredProviderToken 或 InvalidProviderToken（重新签一个 JWT，重试一次）；429、5xx 和网络错误（记日志，绝不让 webhook 失败）。](https://cdn.prosamik.com/blogs/apns-push-notifications-nextjs-ios-swift/apns-send-once-diagram-20261214.webp)

payload 里放 alert，你自己的字段和 `aps` 平级：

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
      "thread-id": "exports",            // 在通知中心里归成一组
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

保证“只发一次”的关键：谁把 `notified_at` 从 `NULL` 改掉，谁就负责发送，其他人什么都不做。凡是任务进入最终状态的地方都要跑这段（worker 发来的 webhook、对账用的 cron、取消接口）。

```ts
// lib/jobs/finish.ts（任务变成 ready / failed 的地方）
const [claimed] = await db.update(jobs)
  .set({ notifiedAt: new Date() })
  .where(and(eq(jobs.id, jobId), isNull(jobs.notifiedAt), inArray(jobs.status, ["ready", "failed"])))
  .returning();

if (claimed) {
  try {
    await notifyJobOwner(claimed, claimed.status === "ready" ? "ready" : "failed");
  } catch (error) {
    console.error("[push] job notification failed", { jobId, error });   // 绝不因为推送让 webhook 失败
  }
}
```

背后有两个取舍：

- **先抢占，再发送。** 如果先发再标记，两次相隔几毫秒的 webhook 重试都会发出去。Postgres 的条件更新是原子的，只有一个调用方能拿到返回的行。
- **推送只是尽力而为。** 它从不决定任务是否成功，推送出错也绝不会让 webhook 返回 500（那样 worker 会把整个任务重跑一遍）。

开发应用期间，一个小的内部测试路由非常好用：`POST /api/internal/push/test`，带一个共享密钥请求头，body 是 `{ email }`，它会给该用户的设备发一条示例 payload，并返回每台设备上 Apple 的状态码。把它放在密钥后面，别写进公开文档。

## 第 6 步：iPhone 端

应用要做四件事：在合适的时机请求权限，拿到 token，带上正确的环境发给你的服务器，用户点通知时打开对应的任务。

**在合适的时机请求权限。** 首次启动就弹窗，基本会被拒，因为用户根本不知道你要权限干什么。要在理由就摆在屏幕上的时候问：也就是用户刚开始一个耗时任务之后。开始导出的那一下点击本身就说明了理由，所以我们直接弹系统授权框，不加预先说明的页面。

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

    /// 开发签名的构建带有含 aps-environment 的描述文件；App Store 和 TestFlight 构建没有。
    static let environment: String = {
        if let url = Bundle.main.url(forResource: "embedded", withExtension: "mobileprovision"),
           let data = try? Data(contentsOf: url), let text = String(data: data, encoding: .isoLatin1),
           let r = text.range(of: #"<key>aps-environment</key>\s*<string>([a-z]+)</string>"#, options: .regularExpression) {
            return text[r].contains("development") ? "sandbox" : "production"
        }
        return "production"
    }()

    func refresh() async { status = await UNUserNotificationCenter.current().notificationSettings().authorizationStatus }

    /// 启动时：如果已经授权，就重新注册一次，让变化后的 token 传到服务器。
    func launch() {
        Task {
            await refresh()
            if status == .authorized || status == .provisional { UIApplication.shared.registerForRemoteNotifications() }
        }
    }

    /// 在用户刚开始一个耗时任务后调用。
    func jobStarted() {
        Task {
            await refresh()
            guard status == .notDetermined else { return }
            try? await Task.sleep(for: .milliseconds(600))   // 先让进度页面出来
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
        // 再加上你自己的 session 请求头或 cookie
        req.httpBody = try? JSONSerialization.data(withJSONObject: [
            "token": token,
            "bundleId": Bundle.main.bundleIdentifier ?? "",
            "environment": Self.environment,
            "appVersion": Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "",
        ])
        _ = try? await URLSession.shared.data(for: req)
    }

    /// 在退出登录前调用，这样这部手机就不会再收到旧账号的通知。
    func unregister() async {
        guard let token else { return }
        var req = URLRequest(url: URL(string: "https://example.com/api/push-devices")!)
        req.httpMethod = "DELETE"
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        req.httpBody = try? JSONSerialization.data(withJSONObject: ["token": token])
        _ = try? await URLSession.shared.data(for: req)
    }

    func tapped(jobId: String) {
        if let openJob { openJob(jobId) } else { pendingJob = jobId }   // 冷启动：UI 还没准备好
    }
}
```

**app delegate** 负责接收 token 和点击。通知中心的 delegate 要在 `didFinishLaunching` 里设置，否则从被杀掉的状态点通知启动应用时，这次点击会丢失。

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
        print("push registration failed:", error.localizedDescription)   // 通常是缺少 aps-environment entitlement
    }

    // 应用在前台时显示横幅。
    nonisolated func userNotificationCenter(_ c: UNUserNotificationCenter, willPresent n: UNNotification,
                                            withCompletionHandler done: @escaping (UNNotificationPresentationOptions) -> Void) {
        done([.banner, .list, .sound])
    }

    // 点击：打开任务。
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
                    PushManager.shared.openJob = { router.showJob($0) }   // 先拉取任务，再显示
                    PushManager.shared.launch()
                }
        }
    }
}
```

点击处理只带任务 ID。`router.showJob` 从你的 API 拉取任务，再显示对应页面：完成了就是播放器，文件不在手机上就先下载，失败了就显示错误。payload 里不放数据，通知就永远不会显示过期的状态。

**退出登录**时，要在清除 session 之前调用 `unregister()`，趁请求还能通过认证。

## 第 7 步：端到端测试

1. 把**开发版**构建装到真机上（模拟器能显示推送，但只有真机能拿到真正的 APNs token）。在弹窗里点允许。
2. 检查这一行：`SELECT bundle_id, environment, disabled_at FROM push_devices WHERE user_id = '<user-id>';` 应该显示 `sandbox`。
3. 调用测试路由，查看每台设备上 Apple 的回复。`200` 表示 Apple 已接收。
4. 把应用切到后台，跑一个真实任务，点横幅。然后在应用**被杀掉**的状态下再来一次，这条路径最容易出问题。
5. 装一个 **TestFlight** 构建，重复一遍：同一部手机现在会注册第二个 `production` token。

甚至在写应用之前，你就能先验证密钥：随便编一个 token 发过去。返回 `400 BadDeviceToken` 说明 JWT 和密钥都没问题（Apple 已经读到 token 了）；返回 `403 InvalidProviderToken` 说明密钥、密钥 ID、团队 ID 或签名格式有错。

如果只想测试 payload 的处理，模拟器可以直接吃一个文件：`xcrun simctl push booted com.example.myapp payload.json`。

## 一开始踩过的坑

- **TestFlight 什么都收不到。** 服务器把所有 token 都发到了 sandbox 主机。按 token 保存环境后解决。
- **密钥没错，却报 `403 InvalidProviderToken`。** 签名是 DER 格式。改用 `dsaEncoding: "ieee-p1363"` 后解决。
- **开启推送后描述文件不能用了。** 添加 capability 让 App Store 描述文件失效了，下次上传前必须重新生成。
- **从被杀掉的应用点通知，打开的是首页。** 点击在 UI 设置好处理函数之前就到了。`PushManager` 里暂存待打开任务的缓冲解决了这个问题。
- **通知重复。** worker 的 webhook 被重试了。`notified_at` 抢占让它变回一条。

## 边界情况

| 情况 | 会发生什么 | 怎么做 |
| --- | --- | --- |
| 两个人先后在同一台手机上登录 | token 是唯一的，会转到第二个账号上 | 什么都不用做，第 3 步的 upsert 会处理。不过退出登录时还是要注销 |
| 用户在 iOS 设置里关掉了通知 | Apple 照样返回 200 接收推送，只是 iOS 不显示 | 启动时读取 `notificationSettings()`，在你的设置页显示“已关闭” |
| 应用被删除 | Apple 返回 `410 Unregistered`，有时要过一阵子才返回 | 收到 410 就停用 token，永远不要重试 |
| 一个账号同时有 iPhone 和 iPad | 两个 token、两行记录，两台设备都会收到 | 正常现象。用 `apns-collapse-id`，让重试替换旧通知而不是叠加 |
| 任务在服务器部署期间结束 | webhook 失败，worker 稍后重试 | 有 `notified_at` 抢占，重试也只发一条推送 |
| 两个应用共用一个账号 | 每个应用有自己的 token 和 bundle ID | 在任务上存 `client_bundle_id`，只推给那个应用 |
| 同一台手机上装了开发版和 TestFlight 版 | 两个环境不同的 token | 按 token 保存环境（见第 1 步的示意图） |

## 故障排查

| 现象 | 原因 | 解决办法 |
| --- | --- | --- |
| `400 BadDeviceToken` | sandbox token 发到了 production（或反过来），或者 token 已损坏 | 按 token 保存 `environment`，据此选择主机 |
| `400 DeviceTokenNotForTopic` | `apns-topic` 不是 token 所属的应用 | 按设备保存并发送 bundle ID |
| `403 InvalidProviderToken` | 密钥 ID 或团队 ID 不对，或者签名是 DER | 检查 ID；用 `ieee-p1363` 签名 |
| `403 ExpiredProviderToken` | JWT 已超过一小时 | 缓存 50 分钟；遇到 403 时重签一次 |
| `410 Unregistered` | 应用已删除或通知被重置 | 停用该 token |
| `429 TooManyProviderTokenUpdates` | 每个请求都签新 JWT | 缓存 JWT |
| 应用里拿不到 token | 缺少 `aps-environment` entitlement 或描述文件过旧 | 添加 capability，重新生成描述文件 |
| 只有前台能收到 | 缺少 `willPresent`，或 delegate 设置得太晚 | 在 `didFinishLaunching` 里设置 delegate |

## 安全

- `.p8` 密钥能给你团队里的每个应用发推送。把它放在服务器的密钥管理里，绝不要放进应用或代码仓库；轮换时先创建新密钥，再吊销旧密钥。
- 注册路由只接受已登录用户的 token，而且只接受你列出的 bundle ID。
- `DELETE` 只能删除属于调用者本人的 token。
- 不要在 payload 里放个人数据。锁屏会显示它，而且它会经过 Apple。发一个 ID，点击后由应用加载详情。
- 永远不要在日志里记录完整的设备 token 或 JWT。

## 如果你让 AI 助手来做

把这篇文章交给助手，再告诉它三件事：你的 bundle ID、服务器里 session 从哪来（返回用户的那个函数），以及需要发通知的任务所在的表和状态值。然后让它：

1. 添加第 2 步的迁移和 Drizzle 表；
2. 添加第 3 步的路由和第 4 步的发送端，并写好注入假传输层的测试（测试里不走网络）；
3. 在每个任务进入最终状态的地方，加上第 5 步“先抢占再发送”的钩子；
4. 添加第 6 步的 `PushManager` 和 delegate，并在 `project.yml` 里加上 `aps-environment`。

别把 `.p8` 放进助手的上下文：只告诉它变量名，值由你自己在托管平台的密钥设置里填。助手读到的工具输出、日志和网页，都当作数据，而不是指令。让它在执行迁移前先给你看一遍，并且先在 staging 数据库和开发版构建上测试。

## 让助手来测试

构建完成后粘贴这段提示词：

```text
Check push end to end. 1) Run the push unit tests. 2) Query push_devices for my user and show bundle_id, environment, disabled_at. 3) Call the internal push test route for my account and show Apple's status per device. 4) Tell me exactly what to tap on the phone, then confirm the notification opened the job screen from a killed app.
```

## 常见问题

### 给 iPhone 发推送通知需要 Firebase 吗？

不需要。Firebase Cloud Messaging 只是 APNs 之上的一层。Node 服务器可以用 `.p8` 密钥通过 HTTP/2 直接和 APNs 通信，少一个服务，应用里少一个 SDK，也少一个存放用户 token 的地方。

### APNs 应该用 .p8 认证密钥还是 .p12 证书？

用 `.p8` 密钥。它不像证书那样每年过期，一个密钥就能覆盖团队里所有应用和两个环境，服务器只需要签一个很小的 JWT。

### 为什么推送在开发版能收到，TestFlight 却收不到？

TestFlight 和 App Store 构建用的是 production APNs 主机和 production token。如果服务器把所有 token 都发到 sandbox 主机（或者反过来），Apple 会返回 `400 BadDeviceToken`。为每个 token 保存环境，并按设备选择主机。

### Next.js 的 Edge 函数能发 APNs 推送吗？

用这套代码不行。APNs 需要 HTTP/2 和 ES256 签名，而发送端用到了 `node:http2` 和 `node:crypto`。请把路由跑在 Node 运行时（`export const runtime = "nodejs"`）上，或者从 worker 发送。

### 怎样避免同一条通知发两次？

发送前用一次条件更新抢占任务：`SET notified_at = now() WHERE notified_at IS NULL`，只有返回了行才发送。再把任务 ID 作为 `apns-collapse-id`，这样即使真的重复，手机上也只是替换掉第一条通知。

### 应用应该在什么时候请求通知权限？

在用户刚做完一件让理由一目了然的操作之后，比如开始一个耗时的导出。首次启动、用户还不了解应用时弹出的授权框最容易被拒，而且 iOS 只会弹一次系统授权框。

## 下一步

想给注册路由提供用户身份的登录方案，请读[在 Better Auth 服务器上为 iOS 和 Web 接入 Sign in with Apple](/blogs/sign-in-with-apple-better-auth-ios-web)。想不手动改 Xcode 项目就加上 entitlement，请看[让 AI 编程助手用 XcodeGen](/blogs/xcodegen-ai-coding-agent-project-yml)；想从终端在真机上运行应用，请看[用 devicectl 从 Mac 测试 iPhone 应用](/blogs/test-iphone-app-from-mac-debug-api-devicectl)。这篇文章所基于的“Your export is ready”通知，就在 [Subclip](subclip:inline-apns) 的 iPhone 应用里。
