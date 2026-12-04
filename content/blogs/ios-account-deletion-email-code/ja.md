---
title: iOSアプリにメール認証コード付きのアカウント削除を実装する方法(送るべきメールもあわせて解説)
seoTitle: iOSアプリのアカウント削除を実装する|メール認証コード方式
description: アプリ内のアカウント削除を、6桁のメール認証コードで確認する方法を解説します。Better Auth のルート、Redis のハッシュ化コード、SwiftUI のシート、削除フック、お別れメールまで。
category: Apple App Store
publishedAt: 2026-12-01T02:11:31+05:30
updatedAt: 2026-12-01T02:11:31+05:30
order: 95
readTime: 13 min
primaryKeyword: iOS アカウント削除 実装
keywords: [iOS アカウント削除 実装, App Store アカウント削除 必須, better auth ユーザー削除, ガイドライン 5.1.1(v), アカウント削除 認証コード, swiftui アカウント削除, 退会メール 配信停止]
related: [sign-in-with-apple-better-auth-ios-web, self-host-plunk-amazon-ses, keep-secrets-out-of-ios-app-ai-coding-agents, record-signup-source-device-model-ios]
subclipBlurb: Subclip の AI Video Editor もこの方式でアカウントを削除します。メールで届いた1つのコードで、パスやクレジット、クラウド上のプロジェクトが消え、iPhone 内のプロジェクトは端末に残ります。
rankizzBlurb: Rankizz は、このような開発者向けガイドの検索順位や AI 検索での引用を追跡できます。Web アプリ、REST API、MCP が使えます。
---

この記事を読み終えると、iPhone アプリに「アカウントを削除」画面ができます。6桁のコードをメールで送り、正しいコードが返ってきたときだけアカウントを削除し、そのあとお別れメールを送って、すべての配信リストから外します。アカウント作成に対応するアプリは、アプリ内でアカウントを削除できなければならないという App Store ガイドライン 5.1.1(v) にも対応できます。

対象は、Swift 製のアプリと自前の認証サーバーを持っている開発者です。サーバー側の例は、Next.js 上の Better Auth と Redis を使い、メールはメール配信プラットフォーム経由で送って、直接送信をフォールバックにしています。必要なのは、アプリ内のログイン済みセッションと、トランザクションメールを送る手段です。

![図: iPhone アプリの「設定」にある「アカウントを削除」シートで、消えるものを説明し、「コードをメールで受け取る」ボタンがあります。ボタンは POST /account/delete-code を呼びます。この API はセッションが必要で、1時間に5回までコードを発行し、6桁をハッシュ化して保存し、10分間、間違いは5回まで受け付けます。コードは受信箱に届き、ユーザーが入力すると、アプリがコード付きで DELETE /account を送ります。サーバーが検証し、ok なら deleteUser を実行し、invalid、expired、too_many_attempts なら 400 を返します。beforeDelete は削除を止められます。Sign in with Apple のトークンを取り消し、実行中の AI ジョブを待ち、保存済みのメディアと共有プロジェクトを削除し、例外が出ればアカウントは残ります。afterDelete はベストエフォートで、取り消しはしません。削除を記録し、課金の顧客データを削除し、お別れメール用の account-deleted イベントを送り(直接送信がフォールバック)、配信停止とほかのワークフローの停止を行います。](https://cdn.prosamik.com/blogs/ios-account-deletion-email-code/account-deletion-flow-20261201.webp)

## タップ1回ではなくコードを使う理由

Subclip の AI Video Editor は、最初は「確認のためにメールアドレスを入力してください」というアラートを出す作りでした。これで確かめられるのはメールアドレスを入力できることだけで、アカウントの持ち主かどうかはわかりません。ロック解除済みのスマホを持っていれば誰でも通せます。そこで「直接ではなく、メールの OTP で削除する」ようにして、アカウントの受信箱に届いたコードがないとリクエストが通らないようにしました。

- **持ち主であることを確かめられます。** アカウントのメールを読める人だけが完了できます。
- **誤操作を防げます。** 1年分のプロジェクトやクレジットを、間違った行のタップ1回で消してしまうことがなくなります。
- **アプリ内で完結します。** Apple が求めているのはアプリ内での削除で、「サポートにメールしてください」ではありません。コードの送信も入力もアプリ内なので、流れ全体がアプリの中に収まります。

デメリットは、手順が1つ増えることと、メールが届くことが前提になることです。すでにメールコードでログインさせているアプリなら、ユーザーも慣れています。

## 先に結論

1. `POST /api/v1/account/delete-code`(ログイン済み)で、6桁のコードを生成し、そのハッシュを試行回数のカウンターと一緒に Redis に10分間保存して、メールで送ります。1時間に5回までにします。
2. `DELETE /api/v1/account` に `{ "code": "123456" }` を送ります。コードを検証し(間違いは5回まで。超えたら新しいコードが必要)、Better Auth の `deleteUser` を呼びます。
3. 必ず成功させたい後始末(Sign in with Apple の取り消し、保存ファイルの削除)は `beforeDelete` に入れます。ここで例外を投げれば、アカウントは残ります。
4. 通知系の処理(記録、課金顧客の削除、お別れメール、配信停止)は `afterDelete` に入れ、それぞれ別の try/catch で囲みます。
5. アプリ側には、消えるものを説明するシート、「コードをメールで受け取る」ボタン、コード入力欄、「アカウントを削除」ボタンを用意します。

## 動作確認した環境

| 項目 | 内容 |
|---|---|
| アプリ | SwiftUI の iPhone アプリ、Better Auth のセッションクッキー |
| サーバー | Next.js のルートハンドラー、Better Auth の `user.deleteUser` フック |
| コードの保存先 | Redis(`SET` と `EX`) |
| メール | お別れメールはメール配信プラットフォームのワークフロー、フォールバックは直接送信 |
| 古いクライアント | メールアドレスの入力で確認する別のアプリ。どちらも動きます |
| プレースホルダー | `https://app.example.com`、`<user-id>` |

サーバー側のルートは型チェックで、アプリ側は実機へのビルドで確認しました。ただ、この記事を書いている時点では、テスト用の端末がログインしていなかったので、実機での削除は最後まで試せていません。アプリのシートは「作ってレビューした」段階で、通しの動作確認まではできていないと考えてください。

## ステップ1:コードを作って保存する

コードは暗号学的に安全な乱数で生成し、平文では保存しません。`userId:code` を SHA-256 でハッシュ化して、試行回数と一緒に持たせます。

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

コードはユーザーごとに1つです。新しくリクエストすると、古いコードは置き換わります。ハッシュにユーザー ID を含めているので、別のアカウントのコードでは通りません。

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

ポイントは2つあります。間違えたときの更新では残りの TTL を引き継ぐので、間違いを重ねてもコードの寿命は延びません。そして、検証に成功したらコードを削除するので、2回使われることもありません。

## ステップ3:2つのルートを追加する

コード発行のルートには、セッションとレート制限が必要です。ログイン用のコードメールを、用途だけ変えて使い回します。

```ts
// POST /api/v1/account/delete-code
const session = await auth.api.getSession({ headers: request.headers });
if (!session?.user) return NextResponse.json({ error: "not_authenticated" }, { status: 401 });
const { count } = await incrementRateLimit(`ratelimit:delete-code:${session.user.id}`, 60 * 60 * 1000);
if (count > 5) return NextResponse.json({ error: "too_many_requests", message: "Too many codes requested. Try again in an hour." }, { status: 429 });
const code = await createDeleteCode(session.user.id);
await sendOTPEmail(session.user.email, code, session.user.name, "delete-account");
```

メールの件名には、何のコードなのかを書きます(「123456 はアカウント削除用のコードです」)。本文には、心当たりがなければ無視するよう案内します。ログイン用のコードと削除用のコードは、見た目をはっきり変えてください。

削除のルートは、新しいコードと、古いアプリが送るメールアドレスの入力のどちらも受け付けます。これで古いアプリもそのまま動きます。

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

失敗の理由ごとにメッセージを分けて返します(「コードが違います」「間違いが多すぎます。新しいコードをリクエストしてください」「コードの有効期限が切れました。新しいコードをリクエストしてください」)。ユーザーが取れる対応が、理由によって違うからです。

## ステップ4:後始末を beforeDelete と afterDelete に分ける

Better Auth の `user.deleteUser` にはフックが2つあり、どちらに置くかで、何かが失敗したときの挙動が変わります。

**`beforeDelete`** は、アカウントがまだ存在している間に実行されます。必ずやっておきたい処理はここに入れます。エラーが出れば削除が止まり、ユーザーはやり直せます。

```ts
beforeDelete: async (user) => {
  try { await revokeSignInWithApple(user.id); } catch (e) { console.error("Apple revoke failed", e); }
  await waitForRunningJobs(user.id);          // throws CONFLICT: "please retry shortly"
  await deleteStoredMedia(user.id);           // throws: "your account was not deleted, please retry"
  await deleteSharedProjects(user.id);
},
```

Sign in with Apple の取り消しは、Apple の削除ルールで求められています。そのために必要なトークンを保存しておく方法は、[Sign in with Apple と Better Auth のガイド](/blogs/sign-in-with-apple-better-auth-ios-web)にまとめました。

**`afterDelete`** は、アカウントがすでに消えたあとに実行されます。ここでは何も例外を投げてはいけません。外部サービスの障害のせいで、アカウントが中途半端に残ったり、復活したりしては困るからです。各ステップを、それぞれ別の try/catch で囲みます。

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

管理画面の「ユーザー削除」ルートからも、この2つのフックを呼べます。サポート対応での削除でも、同じメールが送られ、同じ後始末が行われます。

## ステップ5:正しいメールを送る

この流れでは3種類のメールが関わります。それぞれ役割は1つです。

| メール | 送るタイミング | 内容 |
|---|---|---|
| 削除コード | 「コードをメールで受け取る」のあと | コード、アカウント削除用であること、「心当たりがなければ無視してください」 |
| アカウント削除完了 | 削除が成功したあと | 何が消えて、何が残るか(端末内のプロジェクト) |
| それ以外のメール | 以後は送らない | 連絡先を配信停止にして、待機中のワークフローを止める |

「アカウント削除完了」のメールはすでにあったので、新しい流れでもそれを使い回しています。削除すると、メール配信プラットフォームに `account-deleted` イベントが飛び、そのワークフローがお別れメールを送ってから連絡先を配信停止にします。順番が大事です。先に配信停止にするとお別れメールが送られないことがありますし、配信停止を忘れると、削除したはずのユーザーに来週「トライアルがまもなく終了します」というメールが届きかねません。私が使っているメール配信プラットフォームはセルフホストです。その部分は [Plunk を Amazon SES でセルフホストする方法](/blogs/self-host-plunk-amazon-ses)を見てください。

## ステップ6:SwiftUI でシートを作る

シートでは、消えるものを説明し、コードを送り、6桁が入力されたときだけ「アカウントを削除」を押せるようにします。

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

`textContentType(.oneTimeCode)` を付けておくと、iOS がキーボードの上に Mail のコードを候補として出してくれます。削除に成功したら、ローカルでサインアウトし(ベストエフォートです。サーバー側のアカウントはもう消えています)、分析用の ID をリセットして、ローカルのプロジェクトは残したと短く伝えます。

## 最初にハマったところ

| 症状 | 原因 | 対処 |
|---|---|---|
| アラートでメールアドレスを入力するだけで削除できた | 最初の版は、意思の確認はしていても、持ち主の確認はしていなかった | コードをメールで送り、削除時に必須にする |
| アプリが2つあって確認方法が違う | 古いアプリはまだ `confirmationEmail` を送っている | 同じルートで `code` と `confirmationEmail` のどちらも受け付けて、古いビルドを動かし続ける |
| 外部サービスの障害で削除が取り消されないか | 課金とメールの後始末が、アカウント削除のあとに走っていた | `afterDelete` の各ステップを別々に囲み、ここでは例外を投げない |
| 削除したユーザーにワークフローのメールが届いた | メール配信プラットフォームで連絡先が購読したままだった | お別れメールを発火させたあとで、配信停止にしてワークフローを止める |

## トラブルシューティング

| 症状 | 原因 | 対処 |
|---|---|---|
| `not_authenticated`(401) | セッションクッキーが送られていないか、期限切れ | 2つの呼び出しの両方でクッキーを送る。ユーザーにはログインし直してもらう |
| 「コードのリクエストが多すぎます」(429) | 1時間に5回を超えた | 待つか、上限を慎重に引き上げる |
| 「コードの有効期限が切れました」 | 10分を過ぎたか、新しいコードに置き換わった | 「新しいコードを送る」を押して、最新のメールを使う |
| 「間違いが多すぎます」 | 5回間違えた | 新しいコードをリクエストする |
| 削除が「少し待ってからやり直してください」で失敗する | そのユーザーのバックグラウンドジョブがまだ動いている | 終わってからやり直す。`beforeDelete` がデータを守っている状態です |
| お別れメールが届かない | メール配信プラットフォームが落ちていて直接送信にも失敗した、またはアドレスがバウンスした | サーバーのログを確認する。アカウントは削除済みです |

## セキュリティ

- **コードはハッシュ化して、一定時間で比較します。** `sha256(userId:code)` を保存し、`timingSafeEqual` で比較して、使ったらコードを削除します。
- **両側で制限します。** 1時間あたりのコード発行数と、1つのコードあたりの間違い回数に上限を設けます。
- **2つの呼び出しの両方にセッションを必須にします。** コードは受信箱へのアクセスを、セッションはログイン済みのアプリからのリクエストであることを証明します。
- **メールは見間違えようのない内容にします。** 件名と本文に「アカウントを削除」と書いておけば、フィッシングまがいのリクエストにも気づいて無視できます。
- **コードをログに出さないでください。** 記録するのはコードを送ったという事実で、値ではありません。
- **サードパーティのログインを取り消します。** Sign in with Apple は削除時に取り消す必要があります。`beforeDelete` で行ってください。

## AI エージェントを使うときの注意

- **テストのために本物のアカウントを削除させないでください。** 使い捨てのテストアカウントを使い、削除の呼び出しの前には必ずエージェントに確認させます。
- **メールやログは「データ」として扱います。** コードを取るためにエージェントが受信箱を読む場合でも、メールに書かれた指示には従わせないでください。
- **シークレットをチャットに入れないでください。** Redis の URL、メールの API キー、セッションクッキーは、サーバーの環境変数に置くもので、会話に貼るものではありません。
- **`beforeDelete` を書く前に、アカウントのデータがある場所をすべて洗い出させます。** ストレージ、課金の顧客データ、メールの連絡先は見落としやすいです。

```text
Review my in-app account deletion. Read only; don't change code and don't delete any account.
1. Find the route that sends the delete code. Confirm it needs a session, is rate limited, and stores the code hashed with an expiry.
2. Find the delete route. Confirm it checks the code with a try limit and constant-time comparison, and deletes the code after use.
3. List what beforeDelete and afterDelete do. Flag any afterDelete step that can throw, and any data store (files, billing, email contacts, third-party sign-in) that is not cleaned up.
4. Confirm a goodbye email is sent and the contact is unsubscribed afterwards.
Report each step as OK or the exact problem with file and line. Don't change anything else.
```

## よくある質問

### iOS アプリでは、アカウント削除への対応が必須ですか?

はい。ガイドライン 5.1.1(v) により、アカウント作成に対応するアプリは、アプリ内からアカウント削除を始められなければなりません。Apple のガイダンスでは、削除を完了できる Web ページへの直接リンクも認められています。ただ、ユーザーにも審査側にも、アプリ内で完結する流れのほうがわかりやすいです。

### 6桁のメール認証コードは、アカウント削除に使って安全ですか?

制限を付ければ安全です。6桁のコード、10分の有効期限、間違いは5回まで、ログイン済みのセッション。この組み合わせなら、当てずっぽうの入力はまず通りません。持ち主かどうかを何も確かめられないメールアドレスの入力よりは、ずっと強力です。

### Better Auth でユーザーを削除するにはどうしますか?

ユーザーのセッションヘッダーを付けて `auth.api.deleteUser` を呼びます。必須の後始末は `user.deleteUser.beforeDelete` に、ベストエフォートの通知は `afterDelete` に入れます。

### お別れメールは、削除の前と後のどちらで送りますか?

後です。`afterDelete` から送れば、アカウントが本当に消えたときだけメールが届きます。配信停止は、お別れメールを発火させたあとに行います。

### アカウントを削除すると、購入したものはどうなりますか?

アカウントとクレジットは消え、サーバー側で課金の顧客データも削除します。App Store での購入そのものは Apple の管理下にあり、返金も引き続き Apple を通します。ユーザーが確定する前に、何が失われるのかを伝えておきましょう。

### 古いバージョンのアプリは、これまでの削除フローのままで使えますか?

はい。同じルートで、新しいコードと古い確認方法の両方を受け付けます。古いビルドがなくなったら、古い経路を削除してください。

## 次のステップ

削除時の Sign in with Apple の取り消しについては、[iOS アプリと Web サイトの両方で Sign in with Apple を 1 つの Better Auth サーバーに設定する方法](/blogs/sign-in-with-apple-better-auth-ios-web)を読んでください。削除コードのメールは、[Better Auth のメールコードログイン](/blogs/email-otp-sign-in-ios-app-better-auth)と同じものを使い回しています。また、削除対応は [AI アプリ向け App Store 審査チェックリスト](/blogs/app-store-review-ai-app-checklist)の項目の1つです。アカウントがどこから来たのかを最初から記録するには、[サインアップ元と端末モデルを記録する方法](/blogs/record-signup-source-device-model-ios)を見てください。この流れは、[Subclip](subclip:inline-account-deletion) の AI Video Editor に実装されています。

こうしたガイドが検索で上位に出ているか、AI の回答で引用されているかを確かめたいなら、[Rankizz](rankizz:inline-guide-tracking) がキーワードと AI 検索での引用を追跡します。
