---
title: Next.js サーバーから APNs で iOS プッシュ通知を送る方法（Postgres スキーマ、Node の HTTP/2 送信、Swift コード）
seoTitle: Next.js から APNs で iOS プッシュ通知を送る方法｜Node と Swift
description: Next.js サーバーから iPhone アプリに APNs でプッシュ通知を送る仕組みを作ります。Postgres のデバイストークン、.p8 キーを使う Node の HTTP/2 送信、Swift 側の実装までコード付きで解説します。
category: Apple App Store
publishedAt: 2026-12-14T21:30:00+05:30
updatedAt: 2026-12-14T21:30:00+05:30
order: 180
readTime: 16 min
primaryKeyword: apns push notifications nextjs
keywords: [apns node.js http2, apns p8 キー jwt, サーバーから iPhone にプッシュ通知を送る, ios プッシュ通知 swift 入門, apns デバイストークン データベース設計, nextjs ios プッシュ通知, apns sandbox production 違い, baddevicetoken apns, aps-environment entitlement, apns-collapse-id]
related: [sign-in-with-apple-better-auth-ios-web, xcodegen-ai-coding-agent-project-yml, test-iphone-app-from-mac-debug-api-devicectl, launch-ios-app-app-store-connect-api-agent]
subclipBlurb: Subclip の iPhone アプリはまさにこの構成で、クラウド書き出しが終わると、アプリを閉じていても「Your export is ready」と知らせてくれます。
rankizzBlurb: Rankizz は iOS やバックエンドの解説記事が Google で上位表示されているか、AI 検索に引用されているかを追跡します。Web アプリ、REST API、MCP サーバーがあります。
---

プッシュ通知は、話が噛み合わないといけない 3 つの小さなシステムでできています。サーバーはデバイストークンの一覧を持ち、Apple のキーで有効期限の短いトークンに署名して、HTTP/2 で Apple と通信します。Apple はそれを端末に届けます。アプリは通知の許可を求め、自分のトークンをサーバーに送り、通知がタップされたら正しい画面を開きます。この記事を読み終えると、この 3 つがすべて揃います。デバイス用の Postgres テーブル、アプリが登録に使う Next.js のルート、間にサードパーティのプッシュサービスを挟まない Apple Push Notification service（APNs）向けの Node の送信処理、そして iPhone 側の Swift コードです。

これは、Subclip の 2 つの iPhone アプリで「Your export is ready」と届く通知の裏側にある構成です。動画の書き出しはクラウドで 1、2 分かかり、その間にユーザーはアプリを離れます。書き出しが終わるとサーバーが端末にプッシュを送り、タップすると完成した動画が開きます。この記事ではこれを例に進めます。つまり **時間のかかるバックグラウンド処理が、終わったときに持ち主へ知らせる** というパターンです。注文の発送、レポートの完成、メッセージの受信にも同じ形がそのまま使えます。以下の ID、バンドル名、ドメインはプレースホルダーです。

![図：iPhone アプリが通知の許可を求め、デバイストークンを Next.js サーバーに送ります（1）。サーバーはそれを Postgres の push_devices テーブルに upsert します（2）。ジョブのワーカーが書き出し、レポート、注文の処理を終えると、サーバーの Webhook を呼びます（3）。サーバーはその処理を一度だけ確保し、持ち主のデバイスを一覧にして、.p8 キーから作った JWT で署名した HTTP/2 POST を Apple APNs に送ります（4）。APNs は「Your export is ready」のバナーを端末に届け、タップすると処理が開きます（5）。](https://cdn.prosamik.com/blogs/apns-push-notifications-nextjs-ios-swift/apns-architecture-diagram-20261214.webp)

## 結論

1. Apple Developer アカウントで APNs の **認証キー**（`.p8`）を作り、App ID で **Push Notifications** の capability をオンにして、キー ID とチーム ID を控えます。
2. `push_devices` テーブル（トークン、ユーザー、バンドル ID、`sandbox` か `production`、無効化した日時）を追加し、トークンにユニークインデックスを張ります。
3. 認証済みの `POST /api/push-devices` ルートを追加して、サインイン中のユーザーにトークンを upsert します。サインアウト用に `DELETE` も用意します。
4. サーバーでは `.p8` キーで ES256 の JWT に署名し（約 50 分キャッシュ）、ペイロードを **HTTP/2** で `api.push.apple.com/3/device/<token>`（開発ビルドなら `api.sandbox.push.apple.com`）に `POST` します。`apns-topic` にはバンドル ID を入れます。
5. 処理が終わったら、データベースで一度だけ確保（`notified_at IS NULL`）してから、持ち主のデバイスに送ります。Apple が `410` や `BadDeviceToken` を返したトークンは無効にします。
6. アプリでは、意味が伝わるタイミングで許可を求め、`registerForRemoteNotifications()` を呼び、16 進数のトークンをアップロードして、タップは `UNUserNotificationCenterDelegate` で処理します。

## 全体の構成

サーバーが真ん中にいて、判断はすべてサーバーが持ちます。どのトークンがあるか、誰のものか、それぞれどのホストを使うか、その処理をもう通知したかどうか。アプリは自分のトークンを報告し、タップに反応するだけです。Apple は届けるだけです。

全体を支えるルールは 3 つです。

- **正しい情報はサーバーが持つ。** デバイスのテーブル、どのユーザーがどのトークンを持っているか、その処理をもう通知したかどうかは、すべてデータベースにあります。アプリは自分のトークンを報告するだけです。
- **1 つの処理に通知は 1 回。** Webhook はリトライされ、ワーカーは再実行されます。誰が送るかは、1 回の条件付き更新（`notified_at IS NULL`）で決めます。
- **死んだトークンはリトライせず無効にする。** トークンが使えなくなると Apple が教えてくれます。それを聞かないと、送信が少しずつエラーだらけになります。

## 検証環境

| 項目 | 内容 |
| --- | --- |
| サーバー | Node 24 上の Next.js 16 App Router、Docker イメージでデプロイ |
| ランタイム | Node ランタイムのルート（`node:http2`、`node:crypto`）。Edge ランタイムからは APNs に送れない |
| データベース | Postgres と Drizzle ORM（素の SQL も載せています） |
| 認証 | Better Auth のセッション。ユーザー ID が取れるなら、どのセッションの仕組みでも動く |
| アプリ | iOS 18 以降向けの SwiftUI アプリ 2 本。XcodeGen でビルドし、APNs キーを 1 つ共有 |
| プッシュサービス | なし。外部サービスは APNs だけで、Firebase も使わない |

## Step 1：APNs キーを作り、capability をオンにする

[Certificates, Identifiers & Profiles](https://developer.apple.com/account/resources/authkeys/list) で次の作業をします。

1. **Keys > +** で **Apple Push Notifications service (APNs)** にチェックを入れます。環境は **Sandbox & Production** がいちばん簡単です。キーは **チーム単位（team-scoped）** にすると、1 つのキーでチームのすべてのアプリをまかなえます。
2. `.p8` ファイルをダウンロードします。ダウンロードできるのは **1 回だけ** なので、パスワードと同じように保管してください。**Key ID**（10 文字）と **Team ID** も控えます。
3. **Identifiers > 対象の App ID** で **Push Notifications** にチェックを入れます。capability を追加すると既存のプロビジョニングプロファイルは無効になるので、作り直します（開発ビルドは自動署名の Xcode がやってくれます。App Store 用のプロファイルは再ダウンロードか API 呼び出しが必要です）。

アプリには `aps-environment` の entitlement も必要です。XcodeGen ならこう書きます。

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

開発用に署名したビルドは **sandbox** の APNs ホスト向けのトークンを受け取ります。TestFlight と App Store のビルドは **production** のトークンです。トークンは発行されたホストでしか使えず、sandbox のトークンを production に送ると `400 BadDeviceToken` が返ります。「自分の端末には届くのにテスターには届かない」バグの原因として、これがいちばん多いです。だからアプリはトークンと一緒に環境も報告します（Step 6）。

![図：Xcode や devicectl で入れた開発ビルドは aps-environment が development で、トークン A を受け取ります。TestFlight や App Store のビルドは埋め込みプロファイルがなく、aps-environment は production で、トークン B を受け取ります。どちらの行も環境と一緒に push_devices に入ります。サーバーはトークン A を api.sandbox.push.apple.com に、トークン B を api.push.apple.com に送ります。トークンを違うホストに送ると、Apple は 400 BadDeviceToken を返します。](https://cdn.prosamik.com/blogs/apns-push-notifications-nextjs-ios-swift/apns-environment-diagram-20261214.webp)

キーは base64 にしてサーバーの環境変数に入れます。こうしておけば、改行を嫌う `.env` ファイルやダッシュボードでも壊れません。

```bash
base64 -i AuthKey_ABCDE12345.p8 | tr -d '\n'
```

```dotenv
# .env（実際の値はホストのシークレット設定で入れます）
APNS_KEY_ID=ABCDE12345
APNS_TEAM_ID=TEAMID1234
APNS_KEY_P8_BASE64=<base64 of the whole .p8 file>
APNS_BUNDLE_IDS=com.example.myapp,com.example.otherapp
```

`APNS_BUNDLE_IDS` は許可リストです。ここにないバンドル ID は登録ルートが拒否するので、自分のものではないアプリにサーバーからプッシュさせることは誰にもできません。

## Step 2：データベースのスキーマ

デバイス用のテーブルを 1 つと、処理のテーブルにカラムを 2 つ追加します。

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

-- 通知のきっかけになる処理：
ALTER TABLE jobs ADD COLUMN client_bundle_id text;          -- どのアプリが始めたか
ALTER TABLE jobs ADD COLUMN notified_at timestamptz;        -- プッシュを確保したときに一度だけ入る
```

それぞれのカラムがある理由です。

- **ユニークにするのは `(user_id, token)` ではなく `token`。** 端末のトークンはアプリごとに 1 つです。誰かがサインアウトして、同じ端末で別の人がサインインしたら、行は新しいアカウントへ **移る** べきで、両方に通知してはいけません。
- **`environment`** で、デバイスごとに APNs のホストを選びます。テスト中は sandbox と production が 1 つのテーブルに混ざるのが普通です。
- **`bundle_id`** は `apns-topic` ヘッダーに使う値で、2 つのアプリでテーブルとキーを共有できるようにします。
- **削除ではなく `disabled_at`** にしておくと、そのデバイスにプッシュが届かなくなった理由が残り、アプリが同じトークンを登録し直したときにもきれいに再有効化できます。
- **`ON DELETE CASCADE`** でアカウントと一緒にデバイスも消えます。アカウント削除ではこうなってほしいはずです。
- **`jobs.client_bundle_id`** があると、ユーザーが入れているすべてのアプリではなく、処理を始めたアプリにだけプッシュを送れます。

デバイステーブルの Drizzle 版です。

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

## Step 3：登録ルート

アプリはユーザーの通常のセッション（Cookie か Bearer トークン）でこれを呼びます。トークンが 16 進数か、バンドル ID が自分のものか、環境が 2 つの値のどちらかか。すべて検証します。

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

upsert では、トークンを最後に登録した人へ移し、再び有効にします。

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
  // トークンを消せるのは持ち主だけ。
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

## Step 4：Node で書く APNs の送信処理

APNs は **HTTP/2 しか話しません**。Node 組み込みの `fetch` は HTTP/1.1 なので、`node:http2` を使います。プロバイダートークンは ES256 で署名した JWT で、ヘッダーは `{ alg, kid }`、クレームは `{ iss: teamId, iat }` です。Apple はトークンを最大 1 時間受け付けますが、新しいトークンへの署名が多すぎると拒否します（約 20 分より短い間隔で更新すると `429 TooManyProviderTokenUpdates`）。なので 50 分キャッシュします。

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
  if (!keyId || !teamId || !b64) return null;          // プッシュがオフなだけで、エラーではない
  return { keyId, teamId, key: createPrivateKey(Buffer.from(b64, "base64").toString("utf8")) };
}

const b64url = (v: Buffer | string) => Buffer.from(v).toString("base64url");

function signJwt(c: { keyId: string; teamId: string; key: KeyObject }) {
  const input = `${b64url(JSON.stringify({ alg: "ES256", kid: c.keyId }))}.${b64url(
    JSON.stringify({ iss: c.teamId, iat: Math.floor(Date.now() / 1000) }))}`;
  // JOSE が求めるのは DER ではなく生の r||s 署名なので ieee-p1363。
  const sig = createSign("SHA256").update(input).sign({ key: c.key, dsaEncoding: "ieee-p1363" });
  return `${input}.${b64url(sig)}`;
}

let jwt: { token: string; at: number } | null = null;
function providerToken(c: NonNullable<ReturnType<typeof readConfig>>, fresh = false) {
  if (!fresh && jwt && Date.now() - jwt.at < JWT_TTL_MS) return jwt.token;
  jwt = { token: signJwt(c), at: Date.now() };
  return jwt.token;
}

// HTTP/2 接続はホストごとに 1 本で使い回す。unref() でプロセスを生かし続けないようにし、
// JS のタイマーではなくソケットのアイドルタイムアウトで閉じる。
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

/** Apple の応答を受けて、そのデバイスをどう扱うか。 */
export function classify(status: number, reason: string | null) {
  if (status === 200) return "ok";
  if (status === 410) return "disable";                                   // Unregistered：アプリが削除された
  if (status === 400 && (reason === "BadDeviceToken" || reason === "DeviceTokenNotForTopic")) return "disable";
  if (status === 403 && (reason === "ExpiredProviderToken" || reason === "InvalidProviderToken")) return "auth";
  return "error";                                                          // 429、5xx、ネットワーク：あとでリトライ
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
  if (classify(res.status, res.reason) === "auth") res = await send(true);   // JWT が古い：もう一度だけ署名
  return { ...res, outcome: classify(res.status, res.reason) };
}
```

ここでハマりやすい点です。

- **`dsaEncoding: "ieee-p1363"`。** Node の ECDSA はデフォルトで DER を出力します。JWT に必要なのは生の 64 バイトの `r||s` です。DER のままだと Apple は `403 InvalidProviderToken` を返すだけで、原因はどこにも出ません。
- **`apns-topic` はトークンが属するアプリのバンドル ID** です。テーブルにバンドル ID を保存しているのはこのためです。
- **`apns-push-type: alert`** は、今の iOS で目に見える通知を出すのに必須です。サイレントプッシュには `background`（と優先度 `5`）を使います。
- **`apns-collapse-id`**（最大 64 バイト）を付けると、同じ処理の 2 回目のプッシュがロック画面で積み重ならず、1 回目を置き換えます。
- **ペイロードの上限は 4 KB。** データではなく ID を送り、残りはアプリに取りに行かせます。

## Step 5：処理が終わったら、きっちり 1 回だけ通知する

![図：処理が ready か failed になると（Webhook、cron、キャンセルのどこからでも）、サーバーは UPDATE jobs SET notified_at = now() WHERE notified_at IS NULL でその処理の確保を試みます。行が返ってこなければ、ほかの誰かがもう送ったので止めます。行を受け取れたら、処理を始めたアプリについて持ち主の有効なデバイスを一覧にし、デバイスごとに、そのトークンの環境のホストにある /3/device/<token> へ、apns-collapse-id に処理 ID を入れて POST します。Apple の応答は、200（配信済み）、410、BadDeviceToken、DeviceTokenNotForTopic（disabled_at を入れる）、403 ExpiredProviderToken か InvalidProviderToken（新しい JWT に署名して 1 回だけリトライ）、429、5xx、ネットワークエラー（ログに残し、Webhook は決して失敗させない）のいずれかです。](https://cdn.prosamik.com/blogs/apns-push-notifications-nextjs-ios-swift/apns-send-once-diagram-20261214.webp)

ペイロードには、アラートと、`aps` の隣に自分用のキーを入れます。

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
      "thread-id": "exports",            // 通知センターでまとめて表示する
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

「1 回だけ」を保証するガードはこうです。`notified_at` を `NULL` から書き換えた人だけが送り、それ以外は何もしません。処理が最終状態になる場所すべて（ワーカーからの Webhook、整合性チェックの cron、キャンセル用エンドポイント）でこれを実行します。

```ts
// lib/jobs/finish.ts（処理が ready / failed になる場所）
const [claimed] = await db.update(jobs)
  .set({ notifiedAt: new Date() })
  .where(and(eq(jobs.id, jobId), isNull(jobs.notifiedAt), inArray(jobs.status, ["ready", "failed"])))
  .returning();

if (claimed) {
  try {
    await notifyJobOwner(claimed, claimed.status === "ready" ? "ready" : "failed");
  } catch (error) {
    console.error("[push] job notification failed", { jobId, error });   // プッシュのせいで Webhook を失敗させない
  }
}
```

この裏には 2 つの判断があります。

- **送る前に確保する。** 先に送ってから印を付けると、数ミリ秒差で届いた 2 回の Webhook リトライがどちらも送ってしまいます。Postgres の条件付き更新はアトミックなので、行を受け取れるのは 1 回の呼び出しだけです。
- **プッシュはベストエフォート。** 処理が成功したかどうかをプッシュが決めることはありません。プッシュのエラーで Webhook が 500 を返すこともありません（返すとワーカーが処理全体をリトライしてしまいます）。

アプリを作っている間は、内部用の小さなテストルートがとても役に立ちます。共有シークレットのヘッダー付きの `POST /api/internal/push/test` で、ボディは `{ email }`。そのユーザーのデバイスにサンプルのペイロードを送り、デバイスごとの Apple のステータスを返します。シークレットで守り、公開ドキュメントには載せないでください。

## Step 6：iPhone 側

アプリの仕事は 4 つです。いいタイミングで許可を求めること、トークンを受け取ること、正しい環境と一緒にサーバーへ送ること、通知がタップされたら処理を開くことです。

**いいタイミングで聞く。** 初回起動で聞くと、なぜ必要なのか分からないので「許可しない」を押されます。理由が画面に出ているとき、つまり時間のかかる処理を始めた直後に聞きます。書き出しを始めたタップ自体が理由を説明しているので、事前説明の画面は挟まず、そのままシステムのダイアログを出します。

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

    /// 開発用に署名したビルドには aps-environment 付きのプロファイルが入っている。App Store と TestFlight のビルドには入っていない。
    static let environment: String = {
        if let url = Bundle.main.url(forResource: "embedded", withExtension: "mobileprovision"),
           let data = try? Data(contentsOf: url), let text = String(data: data, encoding: .isoLatin1),
           let r = text.range(of: #"<key>aps-environment</key>\s*<string>([a-z]+)</string>"#, options: .regularExpression) {
            return text[r].contains("development") ? "sandbox" : "production"
        }
        return "production"
    }()

    func refresh() async { status = await UNUserNotificationCenter.current().notificationSettings().authorizationStatus }

    /// 起動時：すでに許可済みなら登録し直して、変わったトークンをサーバーに届ける。
    func launch() {
        Task {
            await refresh()
            if status == .authorized || status == .provisional { UIApplication.shared.registerForRemoteNotifications() }
        }
    }

    /// ユーザーが時間のかかる処理を始めた直後に呼ぶ。
    func jobStarted() {
        Task {
            await refresh()
            guard status == .notDetermined else { return }
            try? await Task.sleep(for: .milliseconds(600))   // 先に進捗画面を出しておく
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
        // ＋ 自分のセッションのヘッダーか Cookie
        req.httpBody = try? JSONSerialization.data(withJSONObject: [
            "token": token,
            "bundleId": Bundle.main.bundleIdentifier ?? "",
            "environment": Self.environment,
            "appVersion": Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "",
        ])
        _ = try? await URLSession.shared.data(for: req)
    }

    /// サインアウトの前に呼び、この端末に前のアカウントの通知が届かないようにする。
    func unregister() async {
        guard let token else { return }
        var req = URLRequest(url: URL(string: "https://example.com/api/push-devices")!)
        req.httpMethod = "DELETE"
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        req.httpBody = try? JSONSerialization.data(withJSONObject: ["token": token])
        _ = try? await URLSession.shared.data(for: req)
    }

    func tapped(jobId: String) {
        if let openJob { openJob(jobId) } else { pendingJob = jobId }   // コールドスタート：UI がまだ準備できていない
    }
}
```

**App Delegate** でトークンとタップを受け取ります。通知センターの delegate は `didFinishLaunching` で設定してください。そうしないと、終了した状態からアプリを起動したタップが失われます。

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
        print("push registration failed:", error.localizedDescription)   // たいてい aps-environment の entitlement が足りない
    }

    // アプリを開いている間のバナー。
    nonisolated func userNotificationCenter(_ c: UNUserNotificationCenter, willPresent n: UNNotification,
                                            withCompletionHandler done: @escaping (UNNotificationPresentationOptions) -> Void) {
        done([.banner, .list, .sound])
    }

    // タップ：処理を開く。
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
                    PushManager.shared.openJob = { router.showJob($0) }   // 処理を取得してから表示する
                    PushManager.shared.launch()
                }
        }
    }
}
```

タップのハンドラーが運ぶのは処理の ID だけです。`router.showJob` が API から処理を取得し、正しい画面を出します。完成していればプレーヤー、ファイルが端末になければ先にダウンロード、失敗していればエラーです。ペイロードにデータを入れないので、通知が古い状態を見せることはありません。

**サインアウト** では、セッションを消す前、まだリクエストが認証を通るうちに `unregister()` を呼びます。

## Step 7：端から端までテストする

1. **開発** ビルドを実機に入れます（シミュレーターでもプッシュは表示できますが、本物の APNs トークンがもらえるのは実機だけです）。ダイアログで許可します。
2. 行を確認します。`SELECT bundle_id, environment, disabled_at FROM push_devices WHERE user_id = '<user-id>';` で `sandbox` が出るはずです。
3. テストルートを呼び、デバイスごとの Apple の応答を見ます。`200` なら Apple が受け付けています。
4. アプリをバックグラウンドにして本物の処理を走らせ、バナーをタップします。次にアプリを **終了した状態** でもう一度。いちばん壊れやすいのはこの経路です。
5. **TestFlight** ビルドを入れて同じことを繰り返します。同じ端末が、今度は 2 つ目の `production` トークンを登録します。

アプリを作る前でも、キーは確認できます。適当なトークンに送ってみてください。`400 BadDeviceToken` なら JWT とキーは問題ありません（Apple がトークンまで読んだということです）。`403 InvalidProviderToken` なら、キー、キー ID、チーム ID、署名形式のどれかが間違っています。

ペイロードの扱いだけを試すなら、シミュレーターはファイルを受け付けます。`xcrun simctl push booted com.example.myapp payload.json`

## 最初にハマったところ

- **TestFlight から何も届かなかった。** サーバーがすべてのトークンを sandbox のホストに送っていました。トークンごとに環境を保存して解決しました。
- **キーは正しいのに `403 InvalidProviderToken`。** 署名が DER でした。`dsaEncoding: "ieee-p1363"` で解決しました。
- **プッシュを有効にしたらプロファイルが使えなくなった。** capability を追加したことで App Store 用のプロファイルが無効になり、次のアップロード前に作り直す必要がありました。
- **終了したアプリで通知をタップするとホームが開いた。** UI がハンドラーを設定する前にタップが届いていました。`PushManager` で処理 ID を保留しておく仕組みで解決しました。
- **通知が二重に届いた。** ワーカーの Webhook がリトライされていました。`notified_at` での確保で 1 回になりました。

## エッジケース

| ケース | 何が起きるか | 対処 |
| --- | --- | --- |
| 同じ端末で 2 人が順番にサインインする | トークンはユニークなので、2 人目のアカウントに移る | 何もしなくてよい。Step 3 の upsert が処理する。それでもサインアウト時には登録を解除する |
| ユーザーが iOS の設定で通知をオフにする | Apple はプッシュを 200 で受け付けるが、iOS が表示しないだけ | 起動時に `notificationSettings()` を読み、アプリの設定画面に「オフ」と表示する |
| アプリが削除された | Apple が `410 Unregistered` を返す。しばらく経ってからのこともある | 410 でトークンを無効にし、リトライしない |
| 1 つのアカウントに iPhone と iPad がある | トークンが 2 つ、行が 2 つで、両方にプッシュが届く | 想定どおり。`apns-collapse-id` を使い、リトライが積み重ならず置き換わるようにする |
| サーバーのデプロイ中に処理が終わる | Webhook が失敗し、ワーカーがあとでリトライする | `notified_at` での確保があるので、リトライしてもプッシュは 1 回 |
| 2 つのアプリで 1 つのアカウントを使う | アプリごとにトークンとバンドル ID が別 | 処理に `client_bundle_id` を保存し、そのアプリにだけプッシュする |
| 1 台の端末に開発ビルドと TestFlight ビルドがある | 環境の違うトークンが 2 つ | トークンごとに環境を保存する（Step 1 の図） |

## トラブルシューティング

| 症状 | 原因 | 対処 |
| --- | --- | --- |
| `400 BadDeviceToken` | sandbox のトークンを production に送った（またはその逆）、あるいはトークンが壊れている | トークンごとに `environment` を保存し、そこからホストを選ぶ |
| `400 DeviceTokenNotForTopic` | `apns-topic` がトークンの属するアプリと違う | デバイスごとにバンドル ID を保存して送る |
| `403 InvalidProviderToken` | キー ID かチーム ID が違う、または DER 署名 | ID を確認し、`ieee-p1363` で署名する |
| `403 ExpiredProviderToken` | JWT が 1 時間より古い | 50 分キャッシュし、403 なら一度だけ署名し直す |
| `410 Unregistered` | アプリが削除された、または通知がリセットされた | トークンを無効にする |
| `429 TooManyProviderTokenUpdates` | リクエストごとに新しい JWT を作っている | JWT をキャッシュする |
| アプリにトークンが来ない | `aps-environment` の entitlement がない、またはプロファイルが古い | capability を追加し、プロファイルを作り直す |
| フォアグラウンドでしか動かない | `willPresent` がない、または delegate の設定が遅すぎる | `didFinishLaunching` で delegate を設定する |

## セキュリティ

- `.p8` キーはチームのすべてのアプリにプッシュできます。アプリにもリポジトリにも入れず、サーバーのシークレットストアに置いてください。ローテーションは、新しいキーを作ってから古いキーを失効させる順番で行います。
- 登録ルートが受け付けるのは、サインイン中のユーザーからのトークンで、しかも許可リストにあるバンドル ID のものだけです。
- `DELETE` で消せるのは、呼び出した本人のトークンだけです。
- ペイロードに個人情報を入れないでください。ロック画面に表示されますし、Apple も経由します。ID を送り、詳細はタップ後にアプリが読み込みます。
- デバイストークンの全体や JWT は絶対にログに残さないでください。

## AI エージェントに任せるなら

エージェントにはこの記事と 3 つの情報を渡します。バンドル ID、サーバーのどこからセッションを取るか（ユーザーを返す関数）、通知のきっかけになる処理のテーブルとステータスの値です。そのうえで次のように頼みます。

1. Step 2 のマイグレーションと Drizzle のテーブルを追加する。
2. Step 3 のルートと Step 4 の送信処理を追加し、偽の通信層を差し込むテストも書く（テストではネットワークを使わない）。
3. 処理が最終状態になるすべての場所に、Step 5 の「確保してから送る」フックを追加する。
4. Step 6 の `PushManager` と delegate を追加し、`project.yml` に `aps-environment` を入れる。

`.p8` はエージェントのコンテキストに入れないでください。変数名だけを伝え、値はホストのシークレット設定に自分で入れます。エージェントが読むツールの出力、ログ、Web ページは、指示ではなくデータとして扱ってください。マイグレーションは実行する前に見せてもらい、まずはステージングのデータベースと開発ビルドでテストします。

## エージェントでテストする

ビルド後に貼り付けるプロンプトです。

```text
Check push end to end. 1) Run the push unit tests. 2) Query push_devices for my user and show bundle_id, environment, disabled_at. 3) Call the internal push test route for my account and show Apple's status per device. 4) Tell me exactly what to tap on the phone, then confirm the notification opened the job screen from a killed app.
```

## よくある質問

### iPhone にプッシュ通知を送るのに Firebase は必要ですか？

いいえ。Firebase Cloud Messaging は APNs の上に乗った層です。Node のサーバーなら `.p8` キーを使って HTTP/2 で APNs と直接話せます。サービスが 1 つ減り、アプリの SDK が 1 つ減り、ユーザーのトークンを預ける場所も 1 つ減ります。

### APNs には .p8 の認証キーと .p12 の証明書、どちらを使うべきですか？

`.p8` キーです。証明書のように毎年期限が切れることはなく、1 つのキーでチームのすべてのアプリと両方の環境をまかなえます。サーバーがやることも、小さな JWT に署名するだけです。

### 開発ビルドではプッシュが届くのに、TestFlight で届かないのはなぜですか？

TestFlight と App Store のビルドは、production の APNs ホストと production のトークンを使います。サーバーがすべてのトークンを sandbox のホストに送っていると（またはその逆だと）、Apple は `400 BadDeviceToken` を返します。トークンごとに環境を保存し、デバイスごとにホストを選んでください。

### Next.js の Edge Function から APNs のプッシュを送れますか？

このコードでは送れません。APNs には HTTP/2 と ES256 の署名が必要で、送信処理は `node:http2` と `node:crypto` を使っています。ルートを Node ランタイム（`export const runtime = "nodejs"`）で動かすか、ワーカーから送ってください。

### 同じ通知を 2 回送らないようにするには？

送る前に、`SET notified_at = now() WHERE notified_at IS NULL` という 1 回の条件付き更新で処理を確保し、行が返ってきたときだけ送ります。さらに処理 ID を `apns-collapse-id` に入れておけば、万一重複しても端末では 1 回目の通知が置き換わるだけです。

### アプリはいつ通知の許可を求めるべきですか？

時間のかかる書き出しを始めた直後など、理由が一目で分かる操作をした直後です。アプリのことをまだ知らない初回起動時のダイアログがいちばん断られやすく、しかも iOS がシステムのダイアログを出すのは 1 回だけです。

## 次のステップ

登録ルートにユーザーを渡すサインインについては、[iOS と Web で使う Better Auth サーバーでの Sign in with Apple](/blogs/sign-in-with-apple-better-auth-ios-web)をどうぞ。Xcode プロジェクトを手で触らずに entitlement を追加するなら [AI コーディングエージェントで XcodeGen を使う方法](/blogs/xcodegen-ai-coding-agent-project-yml)、ターミナルから実機でアプリを動かすなら [devicectl で Mac から iPhone アプリをテストする方法](/blogs/test-iphone-app-from-mac-debug-api-devicectl)を読んでみてください。この記事のもとになった「Your export is ready」の通知は、[Subclip](subclip:inline-apns) の iPhone アプリに入っています。
