---
title: iOSアプリにメールコードで確認するアカウント削除機能を付ける方法(送るべきメールも解説)
seoTitle: iOSアプリのアカウント削除をメールコードで実装する方法
description: アプリ内のアカウント削除を6桁のメールコードで確認する実装を解説。Better Auth のルート、Redis のハッシュ化コード、SwiftUI のシート、削除フック、お別れメールまで。
category: Apple App Store
publishedAt: 2026-12-01T02:11:31+05:30
updatedAt: 2026-12-01T02:11:31+05:30
order: 95
readTime: 13 min
primaryKeyword: iOS アカウント削除 要件
keywords: [iOS アカウント削除 要件, better auth delete user, App Store ガイドライン 5.1.1(v), アカウント削除 メール 認証コード, アカウント削除 SwiftUI, better auth afterdelete フック, アカウント削除 確認メール, 退会ユーザー メール配信停止]
related: [sign-in-with-apple-better-auth-ios-web, self-host-plunk-amazon-ses, keep-secrets-out-of-ios-app-ai-coding-agents, record-signup-source-device-model-ios]
subclipBlurb: Subclip の AI Video Editor はこの方法でアカウントを削除します。パス、クレジット、クラウド上のプロジェクトはメールで届くコード1つで消え、iPhone 内のプロジェクトは端末に残ります。
rankizzBlurb: Rankizz は、このような開発者向けガイドの検索順位や AI 検索での引用を追跡できます。Web アプリ、REST API、MCP に対応しています。
---

このガイドを終えると、iPhone アプリに「アカウントを削除」画面ができます。6桁のコードをメールで送り、正しいコードが戻ってきたときだけアカウントを削除し、そのあとお別れメールを送って、すべてのメーリングリストから外します。アカウント作成機能のあるアプリに、アプリ内でのアカウント削除を求める App Store ガイドライン 5.1.1(v) にも対応できます。

対象は、Swift のアプリと自前の認証サーバーを持っている開発者です。サーバー側のコード例は Next.js 上の Better Auth と Redis で、メールはメールプラットフォーム経由で送り、直接送信をフォールバックにしています。必要なのは、アプリ内のログイン済みセッションと、トランザクションメールを送る手段です。

![図:iPhone アプリの設定にある「アカウントを削除」シートで、消えるものを説明し「コードをメールで送る」ボタンを置きます。ボタンは POST /account/delete-code を呼びます。このルートにはセッションが必要で、コードは1時間に5回まで、6桁をハッシュ化して保存し、10分間・誤入力5回まで有効です。コードが受信箱に届き、ユーザーが入力すると、アプリがコード付きで DELETE /account を送ります。サーバーが検証し、ok なら deleteUser を実行、invalid・expired・too_many_attempts は 400 を返します。beforeDelete は削除を止められます。Sign in with Apple のトークンの失効、実行中の AI ジョブの待機、保存済みメディアと共有プロジェクトの削除を行い、例外が出ればアカウントは残ります。afterDelete はベストエフォートで、元には戻しません。削除の記録、課金顧客の削除、お別れメール用の account-deleted イベント送信(直接送信がフォールバック)、配信停止と他のワークフローの停止を行います。](https://cdn.prosamik.com/blogs/ios-account-deletion-email-code/account-deletion-flow-20261201.webp)

## タップ1回ではなくコードにする理由

Subclip の AI Video Editor では、最初は「確認のためメールアドレスを入力してください」というアラートを出していました。これで確かめられるのはメールアドレスを打てることだけで、アカウントの持ち主かどうかはわかりません。ロック解除済みのスマホを持っていれば誰でも通せます。そこで「メールの OTP で削除したい」と考えて、アカウントの受信箱に届いたコードを添えないと、リクエストが通らないようにしました。

- **持ち主であることを確認できます。** アカウントのメールを読める人だけが最後まで進めます。
- **操作ミスを防げます。** 行を間違えてタップしただけで、1年分のプロジェクトとクレジットが消えることはありません。
- **アプリ内で完結します。** Apple が求めるのはアプリ内での削除で、「サポートにメールしてください」ではありません。コードの送信も入力もアプリ内なので、流れ全体がアプリの中に収まります。

デメリットは、1ステップ増えることと、メールが届くことが前提になることです。すでにメールコードでログインしているアプリなら、ユーザーも慣れているはずです。

## 先に結論

1. `POST /api/v1/account/delete-code`(ログイン済み):6桁のコードを作り、ハッシュを試行回数カウンターと一緒に Redis に10分間保存して、メールで送ります。コードの発行は1時間に5回までです。
2. `DELETE /api/v1/account` に `{ "code": "123456" }` を送る:コードを検証し(誤入力5回で新しいコードが必要になります)、Better Auth の `deleteUser` を呼びます。
3. 必ず成功させたい後始末は `beforeDelete` に入れます(Sign in with Apple の失効、保存ファイルの削除)。ここで例外を投げるとアカウントは残ります。
4. 通知系は `afterDelete` に入れます(記録、課金顧客の削除、お別れメール、配信停止)。それぞれ別々の try/catch で囲みます。
5. アプリ側:何が消えるかを説明するシート、「コードをメールで送る」ボタン、コード入力欄、「アカウントを削除」ボタン。

## 検証した環境

| 項目 | 内容 |
|---|---|
| アプリ | SwiftUI の iPhone アプリ、Better Auth のセッション Cookie |
| サーバー | Next.js のルートハンドラー、Better Auth の `user.deleteUser` フック |
| コードの保存先 | Redis(`SET` と `EX`) |
| メール | お別れメールはメールプラットフォームのワークフロー、フォールバックは直接送信 |
| 旧クライアント | メールアドレスの入力で確認する別アプリ。どちらも動きます |
| プレースホルダー | `https://app.example.com`、`<user-id>` |

サーバーのルートは型チェックで、アプリは実機へのビルドで確認しました。この記事を書いている時点では、テスト用の iPhone がログアウトしていたため、実機での削除の通しテストはしていません。アプリのシートは「作ってレビューした」段階で、エンドツーエンドでの動作確認はまだ、と受け取ってください。

## ステップ1:コードを作って保存する

コードは暗号論的な乱数関数で作り、平文では保存しません。`userId:code` を SHA-256 でハッシュ化し、試行回数カウンターと一緒に持たせます。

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

コードは1ユーザーにつき1つで、新しく発行すると古いものは置き換わります。ハッシュにユーザー ID を含めているので、あるアカウントのコードを別のアカウントで使うことはできません。

## ステップ2:試行回数を制限してコードを検証する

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

ポイントは2つです。誤入力のときは残りの TTL を引き継ぐので、間違えてもコードの寿命は延びません。そして検証に成功したらコードを削除するので、二度は使えません。

## ステップ3:2つのルートを追加する

コード発行のルートにはセッションとレート制限が必要です。ログイン用コードのメールを、目的だけ変えて使い回します。

```ts
// POST /api/v1/account/delete-code
const session = await auth.api.getSession({ headers: request.headers });
if (!session?.user) return NextResponse.json({ error: "not_authenticated" }, { status: 401 });
const { count } = await incrementRateLimit(`ratelimit:delete-code:${session.user.id}`, 60 * 60 * 1000);
if (count > 5) return NextResponse.json({ error: "too_many_requests", message: "Too many codes requested. Try again in an hour." }, { status: 429 });
const code = await createDeleteCode(session.user.id);
await sendOTPEmail(session.user.email, code, session.user.name, "delete-account");
```

メールの件名には、何のコードかを書きます(「123456 はアカウント削除用のコードです」)。本文には、心当たりがなければ無視するよう書いておきます。ログイン用コードと削除用コードは、見た目が同じにならないようにしましょう。

削除ルートは、新しいコードと旧アプリが入力するメールアドレスのどちらも受け付けるので、旧アプリもそのまま動きます。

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

失敗の種類ごとにメッセージを変えて返しましょう(「コードが違います」「誤入力が多すぎます。新しいコードを請求してください」「コードの有効期限が切れました。新しいコードを請求してください」)。ユーザーが取れる対応がそれぞれ違うからです。

## ステップ4:後始末を beforeDelete と afterDelete に分ける

Better Auth の `user.deleteUser` にはフックが2つあり、どちらに入れるかで、失敗したときの挙動が決まります。

**`beforeDelete`** はアカウントがまだ存在している間に走ります。必ず済ませたい処理はここに置きます。エラーが出れば削除は止まり、ユーザーはやり直せます。

```ts
beforeDelete: async (user) => {
  try { await revokeSignInWithApple(user.id); } catch (e) { console.error("Apple revoke failed", e); }
  await waitForRunningJobs(user.id);          // throws CONFLICT: "please retry shortly"
  await deleteStoredMedia(user.id);           // throws: "your account was not deleted, please retry"
  await deleteSharedProjects(user.id);
},
```

Sign in with Apple の失効は、Apple の削除ルールで求められている対応です。そのために必要なトークンの保存方法は、[Sign in with Apple と Better Auth のガイド](/blogs/sign-in-with-apple-better-auth-ios-web)で解説しています。

**`afterDelete`** が走るのは、アカウントがすでに消えたあとです。ここでは何も例外を投げてはいけません。外部サービスの障害で、中途半端に削除されたアカウントができたり、アカウントが復活したりしてはいけないからです。各ステップを、それぞれ別の try/catch で囲みます。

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

管理画面の「ユーザーを削除」ルートからも、同じ2つのフックを呼べます。サポート経由の削除でも、同じメールが届き、同じ後始末が走ります。

## ステップ5:送るべきメールを送る

この流れに関わるメールは3種類で、それぞれ役割は1つです。

| メール | 送るタイミング | 内容 |
|---|---|---|
| 削除コード | 「コードをメールで送る」のあと | コード、アカウント削除用であること、心当たりがなければ無視してよいこと |
| アカウント削除完了 | 削除が成功したあと | 何が消えて、何が残るか(端末内のプロジェクト) |
| それ以外のメール | 今後は送らない | 連絡先は配信停止、保留中のワークフローは停止 |

「アカウント削除完了」のメールはもう用意してあったので、新しい流れでもそれを使い回します。削除すると、メールプラットフォームに `account-deleted` イベントが飛び、そのワークフローがお別れメールを送ってから連絡先の配信を停止します。順番が大事です。先に配信停止するとお別れメールが届かないことがありますし、配信停止を忘れると、削除したはずのユーザーに来週「トライアルがまもなく終了します」というメールが届いてしまいます。私のメールプラットフォームはセルフホストです。その部分は [Plunk を Amazon SES でセルフホストする方法](/blogs/self-host-plunk-amazon-ses)を見てください。

## ステップ6:SwiftUI でシートを作る

シートで何が消えるかを説明し、コードを送り、6桁が入力されたときだけ「アカウントを削除」を押せるようにします。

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

`textContentType(.oneTimeCode)` を付けておくと、iOS がキーボードの上にメールのコードを候補として出してくれます。削除に成功したら、ローカルでサインアウトし(ベストエフォートです。サーバー側のアカウントはすでにありません)、アナリティクスの ID をリセットして、ローカルのプロジェクトは残したことを短く伝えます。

## 最初にハマったところ

| 症状 | 原因 | 対処 |
|---|---|---|
| アラートでメールアドレスを入力するだけで削除できた | 最初の版は意思確認だけで、持ち主の確認になっていなかった | コードをメールで送り、削除時に必須にする |
| 2つのアプリで確認方法が違う | 旧アプリは今も `confirmationEmail` を送る | 同じルートで `code` と `confirmationEmail` のどちらも受け付け、旧ビルドも動かし続ける |
| 外部サービスの障害で削除が取り消されることはある? | 課金とメールの後始末がアカウント削除後に走っていた | `afterDelete` の各ステップを個別に囲み、ここでは例外を投げない |
| 削除したユーザーにワークフローのメールが届いた | メールプラットフォームで連絡先が購読中のままだった | お別れメールを起動したあとで、配信停止とワークフロー停止を行う |

## トラブルシューティング

| 症状 | 原因 | 対処 |
|---|---|---|
| `not_authenticated`(401) | セッション Cookie が送られていない、または期限切れ | 両方の呼び出しで Cookie を送る。ユーザーに再ログインしてもらう |
| 「コードの請求回数が多すぎます」(429) | 1時間に5回を超えた | 待つか、慎重に上限を上げる |
| 「コードの有効期限が切れました」 | 10分を過ぎたか、新しいコードに置き換わった | 「新しいコードを送る」を押し、最新のメールのコードを使う |
| 「誤入力が多すぎます」 | 5回間違えた | 新しいコードを請求する |
| 削除が「少し待ってからやり直してください」で失敗する | ユーザーのバックグラウンドジョブがまだ動いている | 終わってからやり直す。`beforeDelete` がデータを守っているところです |
| お別れメールが届かない | メールプラットフォームが停止中で直接送信も失敗した、またはアドレスがバウンスした | サーバーログを確認する。アカウント自体は削除されています |

## セキュリティ

- **コードはハッシュ化し、定数時間で比較します。** `sha256(userId:code)` を保存し、`timingSafeEqual` で比較して、使い終わったらコードを削除します。
- **両面で制限をかけます。** 1時間あたりのコード発行数と、コード1つあたりの誤入力回数を制限します。
- **どちらの呼び出しもセッションを必須にします。** コードは受信箱へのアクセスを、セッションはリクエストがログイン済みのアプリから来たことを証明します。
- **メールは一目でわかるように書きます。** 件名と本文に「アカウントを削除」と入れて、フィッシングまがいのリクエストに気づいて無視しやすくします。
- **コードをログに残さないでください。** 記録するのはコードを送ったという事実で、コードの値ではありません。
- **外部サービスでのログインを失効させます。** 削除時には Sign in with Apple の失効が必須です。`beforeDelete` で行いましょう。

## AI エージェントを使う場合

- **「テスト」のために実在のアカウントを削除させないでください。** 使い捨てのテストアカウントを使い、削除の呼び出しの前には必ずエージェントに確認させます。
- **メールとログはデータとして扱います。** エージェントが受信箱を読んでコードを取ってくる場合でも、メールに書かれた指示には従わせないでください。
- **シークレットをチャットに載せないでください。** Redis の URL、メールの API キー、セッション Cookie は、会話ではなくサーバーの環境変数に置きます。
- **`beforeDelete` を書く前に、アカウントのデータがある場所をすべて挙げてもらいましょう。** ストレージ、課金顧客、メールの連絡先は、見落としやすいところです。

```text
Review my in-app account deletion. Read only; don't change code and don't delete any account.
1. Find the route that sends the delete code. Confirm it needs a session, is rate limited, and stores the code hashed with an expiry.
2. Find the delete route. Confirm it checks the code with a try limit and constant-time comparison, and deletes the code after use.
3. List what beforeDelete and afterDelete do. Flag any afterDelete step that can throw, and any data store (files, billing, email contacts, third-party sign-in) that is not cleaned up.
4. Confirm a goodbye email is sent and the contact is unsubscribed afterwards.
Report each step as OK or the exact problem with file and line. Don't change anything else.
```

## よくある質問

### iOS アプリにはアカウント削除が必須ですか?

はい。ガイドライン 5.1.1(v) では、アカウント作成に対応するアプリは、アプリ内でアカウント削除を開始できなければならないとされています。Apple のガイダンスでは、削除を完了できる Web ページへの直接リンクも認められています。ただ、ユーザーにもレビュアーにも、アプリ内で完結するほうがわかりやすいです。

### 6桁のメールコードは、アカウント削除に十分な安全性がありますか?

制限をかければ十分です。6桁のコード、10分の有効期限、誤入力5回まで、ログイン済みセッションという条件が重なれば、総当たりで当てるのは現実的ではありません。持ち主の確認にならないメールアドレスの入力よりは、ずっと強力です。

### Better Auth でユーザーを削除するには?

ユーザーのセッションヘッダーを付けて `auth.api.deleteUser` を呼びます。必須の後始末は `user.deleteUser.beforeDelete` に、ベストエフォートの通知は `afterDelete` に入れます。

### お別れメールは削除の前と後のどちらで送りますか?

後です。`afterDelete` から送れば、アカウントが本当に消えたときだけ届きます。連絡先の配信停止は、お別れメールを起動したあとに行います。

### アカウントを削除すると購入はどうなりますか?

アカウントとクレジットは削除され、私のサーバーは課金顧客のレコードも削除します。App Store での購入そのものは Apple の管轄で、返金も Apple を通して行われます。確認してもらう前に、何を失うのかをユーザーに伝えておきましょう。

### 旧バージョンのアプリは、これまでの削除フローのままでも大丈夫ですか?

はい。同じルートで新しいコードと旧来の確認の両方を受け付けておき、旧ビルドがなくなったら古い経路を削除します。

## 次のステップ

削除時の Sign in with Apple の失効については、[1つの Better Auth サーバーで iOS アプリと Web サイトの Sign in with Apple を設定する方法](/blogs/sign-in-with-apple-better-auth-ios-web)を読んでください。削除コードのメールは、[Better Auth のメールコードログイン](/blogs/email-otp-sign-in-ios-app-better-auth)と同じものを使い回しています。アカウント削除は、[AI アプリの App Store 審査チェックリスト](/blogs/app-store-review-ai-app-checklist)の項目の1つでもあります。そもそもアカウントがどこから来たかを記録するには、[サインアップ元と端末モデルを記録する方法](/blogs/record-signup-source-device-model-ios)をどうぞ。この流れは、[Subclip](subclip:inline-account-deletion) の AI Video Editor に実装されています。

このようなガイドが検索で上位に出ているか、AI の回答で引用されているかを知りたいときは、キーワードと AI 検索での引用を追跡できる [Rankizz](rankizz:inline-guide-tracking) をどうぞ。
