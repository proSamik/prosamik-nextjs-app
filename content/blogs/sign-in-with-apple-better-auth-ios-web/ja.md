---
title: Sign in with Apple を iOS アプリ 2 本と Web サイトで使う:Better Auth サーバー 1 台での設定方法
seoTitle: Better Auth で iOS と Web に Sign in with Apple を追加する方法
description: iOS アプリ 2 本と Web サイトを Better Auth サーバー 1 台で Sign in with Apple に対応させる手順です。App ID のグループ化、Services ID、クライアントシークレット JWT、メールリレー、ngrok でのテストまで解説します。
category: Apple App Store
publishedAt: 2026-12-01T02:12:52+05:30
updatedAt: 2026-12-01T02:12:52+05:30
order: 88
readTime: 24 min
primaryKeyword: Sign in with Apple Better Auth
keywords: [Better Auth Apple ログイン, Sign in with Apple iOS Web, Sign in with Apple App ID グループ化, Apple Services ID リターン URL, Apple クライアントシークレット JWT, Sign in with Apple localhost ngrok, Apple プライベートメールリレー SPF, Sign in with Apple トークン取り消し アカウント削除]
related: [google-sign-in-ios-better-auth, apple-sign-in-supabase-ios-tutorial, launch-ios-app-app-store-connect-api-agent, cloudflare-tunnel-guide]
subclipBlurb: Subclip は iPhone アプリ 2 本と Web サイトで、Better Auth サーバー上の同じ Sign in with Apple 設定を共有しています。同じ Apple ID なら、どこから入っても同じ Subclip アカウントです。
rankizzBlurb: Rankizz は、Apple や認証まわりの解説記事が Google で上位に出ているか、AI 検索に引用されているかを追跡できます。Web アプリ、REST API、MCP に対応しています。
---

この記事の手順を終えると、iPhone アプリ 2 本と Web サイトのすべてに「Apple で続ける」ボタンが付き、同じ Apple ID なら 3 つとも同じアカウントに入れます。アプリでは Apple のネイティブシートを使い、ID トークンをサーバーに送ります。Web サイトは通常のリダイレクトです。Better Auth サーバー 1 台が両方を検証し、Apple のクライアントシークレットも自動で作り、アカウント削除のときは Apple 側のサインインも取り消します。この取り消しは App Review で求められます。

## 先に結論

1. **App ID:** 2 つのアプリの両方で Sign In with Apple を有効にします。片方を**プライマリ App ID**にして、もう片方をそれに**グループ化**します。グループ内のアプリと Web サイトは、同じ Apple ユーザー ID を受け取ります。
2. **Services ID** を Web サイト用に作ります。プライマリ App ID、ドメイン、リターン URL `https://app.example.com/api/auth/callback/apple` を設定します。
3. Sign in with Apple を有効にした**キー**を作ります。`.p8` は 1 回しかダウンロードできないので、Key ID も控えておきます。
4. **メールリレー:** 送信元ドメインと、使うすべての送信元アドレスを Sign in with Apple for Email Communication に登録します。登録しないと、「メールを非公開」を選んだユーザーにメールが届きません。
5. **サーバー:** 起動時にキーからクライアントシークレット JWT(ES256、`sub` = クライアント ID)を生成します。Better Auth の `apple` プロバイダーは `clientId: servicesId` と `audience: [servicesId, ...bundleIds]` で設定します。
6. **アプリ:** SHA-256 でハッシュした nonce を付けて `ASAuthorizationAppleIDProvider` を使い、ID トークンと生の nonce を `POST /api/auth/sign-in/social` に送ります。認証コードもサーバーに送っておくと、アカウント削除時にトークンを取り消せます。
7. **ローカルでのテスト:** Apple は `localhost` を受け付けません。https のトンネルを使い、Services ID に追加して、開発中は Better Auth の base URL をそのトンネルに向けます。

## なぜ 1 つのサーバーにまとめるのか

もともと Web サイトにはメールコードでのサインインと Google ログインがありました。iPhone アプリにも Google ログインを入れるなら、Apple も入れる必要があります(App Store ガイドライン 4.8 では、サードパーティのログインと並べて、プライバシーに配慮した同等のログイン手段を求めています)。アプリごとに別々の認証基盤を作るのは避けたかったんです。

- **1 人 1 アカウント。** パス、クレジット、同期したプロジェクトはサーバーにあります。2 本目のアプリで Apple ログインしたときに新しいアカウントができてしまうと、1 本目で買ったものが見えなくなります。
- **エンドポイントは 1 つ。** 両方のアプリと Web サイトが同じ Better Auth インスタンスを呼びます。3 本目のアプリを足すときは、環境変数に Bundle ID を 1 つ足すだけです。
- **取り消しも 1 か所。** アカウント削除はサーバーで動くので、Apple のリフレッシュトークンを持つのもサーバーにするのが自然です。

![図:iPhone アプリ A と B はネイティブの ID トークンを送り、Web サイトは /callback/provider への OAuth リダイレクトを使う。どれも 1 台の Better Auth サーバーに届き、その apple の audience は Services ID と 2 つの Bundle ID、google の clientId は Web クライアントと 2 つの iOS クライアントを並べたもの。信頼できるプロバイダーでのアカウントリンクにより、同じメールアドレスは同じアカウントに対応づけられる。サーバーは Apple と Google でトークンを検証し、アカウント削除時に Apple のトークンを取り消す。](https://cdn.prosamik.com/blogs/sign-in-with-apple-better-auth-ios-web/identity-architecture-diagram-20261201.webp)

図の Google 側については [Better Auth で iOS アプリに Google ログインを追加する方法](/blogs/google-sign-in-ios-better-auth)で解説しています。

## 使った環境

| 項目 | 内容 |
|---|---|
| サーバー | Next.js と Better Auth 1.6.23、Drizzle 経由の Postgres、Coolify 上で稼働 |
| アプリ | SwiftUI アプリ 2 本。`app.example.editor`(プライマリ)と `app.example.captions`(グループ化する側) |
| Web サイト | `app.example.com` と `www.app.example.com` |
| ローカル用トンネル | 予約済みの無料ドメインを使った ngrok、`<your-subdomain>.ngrok-free.app` |
| メール送信 | ルートドメインで使っているトランザクションメールのサービス。SPF は設定済み |
| プレースホルダー | `<team-id>`、`<key-id>`、`MY_APPLE_*` という変数名 |

## 始める前に:この記事で使う値

先にこれらを集めておきましょう。以降の手順ですべて使いますし、最後にサーバーにも必要です。ダミーの値は自分のものに置き換えてください。

| 項目 | この記事で使うダミー値 | 本物の値の入手先 |
|---|---|---|
| Team ID | `<team-id>`(10 文字) | developer.apple.com の Membership details |
| 1 本目のアプリの Bundle ID(プライマリにする) | `app.example.editor` | Xcode のターゲット、General、Bundle Identifier |
| 2 本目のアプリの Bundle ID(グループ化する) | `app.example.captions` | 同じ場所で 2 本目のアプリを見る |
| Web サイトのドメイン | `app.example.com`(と `www.app.example.com`) | 自分の DNS |
| Services ID(Web 用のクライアント ID) | `app.example.web` | ステップ 3 で自分で決める |
| リターン URL | `https://www.app.example.com/api/auth/callback/apple` | サイト上の Better Auth のコールバックパス |
| Key ID | `<key-id>`(10 文字) | ステップ 4 でキーを作ると表示される |
| 送信元アドレス | `app.example.com` の `noreply`、`hello`、`support` | コードとメールテンプレート |

Apple Developer アカウントでは、**Account Holder** か **Admin** のロールが必要です。App Manager では識別子やキーを編集できません。

## ステップ 1:1 本目のアプリで Sign in with Apple を有効にする(プライマリ App ID)

Apple は 1 人に対してチームごとに 1 つのユーザー ID を割り当てますが、同じユーザー ID が見えるのは同じグループのアプリだけです。1 本目のアプリがグループの「プライマリ」になります。

1. **developer.apple.com** を開いてサインインし、**Account**、**Certificates, IDs & Profiles** の順にクリックします(直接リンク:developer.apple.com/account/resources/identifiers)。
2. 左のメニューで **Identifiers** をクリックします。一覧には **App IDs** が表示されます。
3. **app.example.editor** をクリックします。
4. **Capabilities** の一覧を **Sign In with Apple** までスクロールして、チェックを入れます。
5. その横の **Edit** をクリックします。2 つの選択肢があるダイアログが開きます。
6. **Enable as a primary App ID** を選び、ダイアログの **Save** をクリックします。
7. ページ右上の **Save** をクリックし、プロビジョニングプロファイルについての警告で **Confirm** をクリックします。

**Sign In with Apple** にチェックが入り、その下に「Primary App ID」と出ていれば成功です。**Edit** がグレーアウトしているときは、まだチェックが入っていません。

## ステップ 2:2 本目のアプリを 1 本目にグループ化する

1. **Identifiers** に戻り、**app.example.captions** をクリックします。
2. **Sign In with Apple** にチェックを入れて、**Edit** をクリックします。
3. **Group with an existing primary App ID** を選び、メニューから **app.example.editor** を選びます。**Save** をクリックします。
4. ページ右上の **Save**、続けて **Confirm** をクリックします。

Capability の下に「Grouped with app.example.editor」と出ていれば成功です。

Capability を保存すると、プロビジョニングプロファイルが無効になることがあります。Xcode の自動署名は、サインインできていれば次のビルドで新しいプロファイルを作ってくれます(サインインできなかったときの話はステップ 9 にあります)。

![図:プライマリ App ID の app.example.editor は、Sign in with Apple がプライマリとして有効。グループ化された App ID の app.example.captions はその下にぶら下がり、Web 用の Services ID app.example.web はそれをプライマリ App ID として使い、ドメインとリターン URL を持つ。.p8 キーはそのプライマリ向けに設定され、クライアントシークレット JWT に署名する。結果として、2 つのアプリと Web で、チームごとの Apple ユーザー ID が 1 つになる。プライマリ App ID は絶対に削除しないこと。](https://cdn.prosamik.com/blogs/sign-in-with-apple-better-auth-ios-web/apple-id-grouping-diagram-20261201.webp)

この段階で気になったことが 2 つあります。

- **グループ化した側のアプリを、プライマリより先にリリースできますか?** できます。グループ化は設定を共有するだけです。プライマリのアプリはリリースどころか、審査に出す必要もありません。審査もアプリごとに別々です。私はグループ化した側を先に出す予定でした。
- **プライマリを後から削除できますか?** 削除しないでください。グループ化したアプリと Services ID がそれに依存しています。そのアプリを出さなくても残しておきましょう。また、グループ化したアプリがあると、片方を別のデベロッパーアカウントに移管するのも難しくなります。Apple でのサインイン情報を移行する必要があるためです。

## ステップ 3:Services ID を作って設定する(Web サイト用)

Web サイトには Bundle ID がないので、Apple は Services ID を用意しています。これが Web の `client_id` になります。

**作成する:**

1. **Identifiers** で、タイトルの横にある青い **+** をクリックします。
2. **Services IDs** を選んで **Continue** をクリックします。
3. 次のように入力します。
   - **Description:** `Example web sign-in`。Apple のサインインページに表示されます(「Use your Apple Account to sign in to Example web sign-in」)。読んで分かる名前にしておきましょう。
   - **Identifier:** `app.example.web`。
4. **Continue**、続けて **Register** をクリックします。

**見つからないとき。** Identifiers の一覧は、デフォルトでは App ID しか表示しません。**一覧の右上**にあるドロップダウン(**App IDs** と出ています)を開いて、**Services IDs** に切り替えてください。私は「作成できていない?」としばらく悩みましたが、フィルターで隠れていただけでした。

**設定する:**

1. ドロップダウンを **Services IDs** にして、**app.example.web** をクリックします。
2. **Sign In with Apple** にチェックを入れ、**Configure** をクリックします。「Web Authentication Configuration」ダイアログが開きます。
3. **Primary App ID:** **app.example.editor** を選びます。
4. **先にローカルテスト用のアドレスを用意します**(あとで戻らなくて済むように、今やっておきましょう)。Apple が受け付けるのは公開された `https` のアドレスだけです。そのためローカルでテストするには、固定ドメインのトンネルが必要です。
   - **ngrok:** ngrok のダッシュボードで **Domains** を開き、無料の固定ドメインを取得します。たとえば `<your-subdomain>.ngrok-free.app` です。あとで `ngrok http --url=<your-subdomain>.ngrok-free.app 3000` を実行します。
   - **Cloudflare Tunnel:** 名前付きトンネルを作って、自分のドメインのホスト名を `http://localhost:3000` にルーティングします。たとえば `dev.app.example.com` です。手軽な `trycloudflare.com` のトンネルは起動のたびにランダムな名前になるので、ここには向きません。詳しくは [Cloudflare Tunnel ガイド](/blogs/cloudflare-tunnel-guide)を見てください。
5. **Website URLs** の横の **+** をクリックして、本番とトンネルをまとめて入力します。
   - **Domains and Subdomains:** `app.example.com,www.app.example.com,<your-subdomain>.ngrok-free.app`(カンマ区切り、`https://` は付けません。Cloudflare を選んだなら、ngrok の代わりにそのホスト名を入れます)。
   - **Return URLs**(1 行に 1 つ):
     - `https://www.app.example.com/api/auth/callback/apple`
     - `https://<your-subdomain>.ngrok-free.app/api/auth/callback/apple`
6. **Next**、**Done**、**Continue**、**Save** の順にクリックします。

もう一度 **Configure** を開いたとき、すべてのドメインと 2 つのリターン URL が並んでいれば成功です。トンネルの項目を残しておいても、本番では問題ありません。Apple はサーバーが指定したリターン URL にしかリダイレクトせず、本番サーバーは必ず本番のものを指定するからです。

![Services ID 用の Apple の Web Authentication Configuration ダイアログ。プライマリ App ID が選択されていて(ぼかし)、Domains and Subdomains に 2 つのドメインと ngrok のドメイン(ぼかし)、Return URLs に /api/auth/callback/apple で終わる本番のリターン URL と ngrok のリターン URL 2 つ(ぼかし)が入っている。](https://cdn.prosamik.com/blogs/sign-in-with-apple-better-auth-ios-web/services-id-web-config-20261201.webp)

リターン URL は `https` が必須です。Apple は `localhost` と IP アドレスを拒否します。だからトンネルを今のうちに登録しておくわけです(ステップ 11 で使います)。識別子はサーバーの変数と完全に一致させてください。1 文字でも違うと、Web サイトで `invalid_client` になります。iPhone アプリは Services ID をまったく使いません。

## ステップ 4:キーを作る

1. 左のメニューで **Keys** をクリックし、青い **+** をクリックします。
2. **Key Name:** `Example Sign in with Apple`。
3. **Sign in with Apple** にチェックを入れ、その横の **Configure** をクリックします。
4. **Primary App ID:** **app.example.editor** を選んで **Save** をクリックします。
5. **Continue**、続けて **Register** をクリックします。
6. **Download** をクリックします。`AuthKey_<key-id>.p8` のような名前のファイルが手に入ります。ダウンロードできるのは 1 回だけです。
7. ページに表示された **Key ID** をコピーします。

`.p8` は git にも、アプリにも、チャットにも入れないでください。置いていいのは、サーバーのシークレット設定だけです。なくしたら、そのキーを取り消して新しく作り直します。

## ステップ 5:「メールを非公開」用にメール送信元を登録する

「メールを非公開」を選んだ人は、`@privaterelay.appleid.com` のアドレスを教えてくれます。Apple がそのアドレスから本人の受信箱に転送してくれるのは、あなたが登録した送信元からのメールだけです。

1. 左のメニューで **Services** をクリックします。
2. **Sign in with Apple for Email Communication** の下の **Configure** をクリックします。
3. **Email Sources** の横の **+** をクリックします。
4. **Domains and Subdomains** に、送信ドメインの `app.example.com` を追加します。
5. **Email Addresses** に、送信に使うアドレスをすべて 1 行ずつ追加します。例としては `app.example.com` の `noreply`、`hello`、`support` の各アドレスです。自分の分を調べるには、コードで `from:` を検索して、メール配信ツールにあるすべてのテンプレートの送信元を確認します。私はコードとテンプレートで 5 つ見つけて、サポート用にもう 1 つ足しました。
6. **Next**、続けて **Register** をクリックします。

各行の横に緑の **SPF** チェックが付いていれば成功です。赤いマークは、そのドメインの SPF レコードを Apple が見つけられなかったという意味です。

![Apple の Configure Sign in with Apple for Email Communication ページ。メール送信元として、緑の SPF チェック付きのルートドメイン、赤い SPF マーク付きの www サブドメイン、緑の SPF チェック付きの 6 つのメールアドレス(ぼかし)が並んでいる。](https://cdn.prosamik.com/blogs/sign-in-with-apple-better-auth-ios-web/apple-email-sources-spf-20261201.webp)

**`www` の SPF が赤くなった理由。** ここにも `www.app.example.com` を追加していました。`www` はルートドメインを指す CNAME で、Apple のチェックはそれをたどりません。そのため `www` 自体には SPF レコードが見つからなかったわけです。`@www.` のアドレスから送ることはないので、この行は不要です。クリックして **Remove** で消しましょう。緑にするためだけに `www` へ SPF レコードを足すのはやめてください。`www` が属するのは Services ID(ステップ 3)で、ここではありません。

もう 1 つ、あらかじめ考えておきたいことがあります。「メールを非公開」のアドレスは、その人がメールコードのアカウントで使っていたメールアドレスとは別物です。アカウントリンクでは照合できないので、その人には 2 つ目のアカウントができてしまいます。そのため私のアプリでは、ボタンの下に「すでにアカウントをお持ちですか?メールコードでサインイン」と出しています。

## ステップ 6:サーバーの環境変数に値を入れる

ホスティング先のシークレット設定を開き(Coolify ならアプリの **Environment Variables**、Vercel なら **Settings, Environment Variables**、あるいはサーバー専用の `.env`)、次を追加します。

```bash
MY_APPLE_SERVICES_ID=app.example.web
MY_APPLE_TEAM_ID=<team-id>
MY_APPLE_KEY_ID=<key-id>
MY_APPLE_PRIVATE_KEY=<paste the whole .p8: open it in a text editor and copy everything, BEGIN and END lines included>
MY_APPLE_BUNDLE_IDS=app.example.editor,app.example.captions
```

どれも `NEXT_PUBLIC_` で始めないでください。サーバー専用です。保存したら再デプロイして、サーバーに読み込ませます。

**次に進む前の確認:**

| 確認項目 | あるべき値 |
|---|---|
| `MY_APPLE_SERVICES_ID` | ステップ 3 の Services ID と完全に同じ |
| `MY_APPLE_KEY_ID` | ステップ 4 の Key ID。`.p8` のファイル名と一致している |
| `MY_APPLE_BUNDLE_IDS` | 2 つの Bundle ID をカンマ区切りで、スペースなし |
| `MY_APPLE_PRIVATE_KEY` | `-----BEGIN` で始まり、`-----END` の行で終わる |

私が使っているホスティングは `.p8` を 1 行の値として保存するので、改行が失われることがありました。管理画面と格闘する代わりに、受け取った値から PEM を組み立て直す処理をサーバーに入れています。

```ts
export function applePrivateKeyPem(raw = process.env.MY_APPLE_PRIVATE_KEY ?? ""): string | null {
  const label = "PRIVATE KEY";
  const text = raw.replace(/\\n/g, "\n").trim();
  const body = text.replace(/-----(BEGIN|END) [A-Z ]+-----/g, "").replace(/\s+/g, "");
  if (!body) return null;
  return `-----BEGIN ${label}-----\n${body.match(/.{1,64}/g)!.join("\n")}\n-----END ${label}-----\n`;
}
```

## ステップ 7:サーバーでクライアントシークレットを生成する

Apple の「クライアントシークレット」は固定の文字列ではありません。キーで署名する JWT で、有効期間は最長 6 か月です。環境変数に 1 つ貼り付けただけだと、期限が切れた日にサインインが壊れます。私のサーバーは起動時に、Node 標準の crypto で作っています。

```ts
import { createPrivateKey, sign } from "node:crypto";

export function appleClientSecret(sub: string): string | null {
  const teamId = process.env.MY_APPLE_TEAM_ID, keyId = process.env.MY_APPLE_KEY_ID, pem = applePrivateKeyPem();
  if (!sub || !teamId || !keyId || !pem) return null;
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const head = b64({ alg: "ES256", kid: keyId, typ: "JWT" });
  const body = b64({ iss: teamId, iat: now, exp: now + 150 * 24 * 3600, aud: "https://appleid.apple.com", sub });
  const sig = sign("sha256", Buffer.from(`${head}.${body}`), { key: createPrivateKey(pem), dsaEncoding: "ieee-p1363" });
  return `${head}.${body}.${sig.toString("base64url")}`;
}
```

大事な点が 2 つあります。

- **`dsaEncoding: "ieee-p1363"`。** ES256 の JWT には、64 バイトの生の署名が必要です。Node のデフォルトの DER エンコードでは、Apple に拒否される署名ができます。
- **`sub` は、Apple に名乗るクライアント ID です。** Web サイトなら Services ID です。iPhone アプリの認証コードをサーバーが交換するとき(ステップ 10)は、`sub` をそのアプリの Bundle ID にする必要があります。そのため、この関数は引数で受け取ります。

シークレットの有効期間は 150 日で、デプロイのたびに新しく作られます。再起動なしでそれ以上動き続ける可能性があるなら、タイマーで作り直してください。

## ステップ 8:Better Auth の apple プロバイダーを設定する

```ts
const bundleIds = (process.env.MY_APPLE_BUNDLE_IDS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
const servicesId = process.env.MY_APPLE_SERVICES_ID ?? "";
const appleSecret = appleClientSecret(servicesId);

export const auth = betterAuth({
  trustedOrigins: [
    "https://appleid.apple.com",   // Apple posts the web callback from this origin
  ],
  socialProviders: {
    ...(appleSecret ? {
      apple: {
        clientId: servicesId,
        clientSecret: appleSecret,
        // Web tokens carry the Services ID; app tokens carry the app's bundle ID.
        audience: [servicesId, ...bundleIds],
      },
    } : {}),
  },
  account: { accountLinking: { enabled: true, trustedProviders: ["google", "apple"] } },
});
```

それぞれの意味です。

- **`audience`。** Better Auth は Apple の ID トークンの `aud` を、`audience` を設定していればそれと、なければ `appBundleIdentifier`、それもなければ `clientId` と照合します。アプリ 2 本と Web サイトの 3 つをすべて受け付けられるのは、配列だけです。
- **`trustedOrigins` の `https://appleid.apple.com`。** Apple の Web フローは、Apple 自身のオリジンからのフォーム POST で戻ってきます。これがないと、Better Auth のオリジンチェックがコールバックを拒否します。
- **条件分岐。** キーが設定されていないとき(たとえば新しい開発マシン)は、認証サーバー全体がクラッシュする代わりに、プロバイダーが単に無くなります。

Better Auth は他にも、発行者、Apple の公開鍵による署名、最大 1 時間というトークンの有効期間、nonce を確認します。

## ステップ 9:iPhone アプリでネイティブのサインインを実装する

entitlement を追加します。xcodegen なら、`project.yml` に 3 行足すだけです。

```yaml
targets:
  MyEditor:
    entitlements:
      path: MyEditor.entitlements
      properties:
        com.apple.developer.applesignin: [Default]
```

次に、ハッシュした nonce を付けて認証情報をリクエストします。Apple はそのハッシュを ID トークンに入れます。サーバーは生の値を受け取って、自分でハッシュして比較します。

```swift
let nonce = randomString()
let request = ASAuthorizationAppleIDProvider().createRequest()
request.requestedScopes = [.fullName, .email]
request.nonce = sha256Hex(nonce)   // Apple embeds this hash in the token
// ... ASAuthorizationController with a delegate, bridged to async/await ...
let token = String(data: credential.identityToken!, encoding: .utf8)!
let code = credential.authorizationCode.flatMap { String(data: $0, encoding: .utf8) }
// Apple sends the name only the first time someone signs in to this app.
let name = [credential.fullName?.givenName, credential.fullName?.familyName].compactMap { $0 }.joined(separator: " ")

_ = try await client.signIn.social(with: .init(provider: "apple", idToken: .init(token: token, nonce: nonce)))
```

Face ID つきの Apple のシートが出て、そのあとサインイン済みのセッションになれば成功です。名前が必要なら、すぐに保存してください。次回のサインインには含まれません。

![iPhone アプリの「Sign in to export」シート。白い Continue with Google ボタン、黒い Continue with Apple ボタン、メール欄とその下の Continue with email ボタンが並んでいる。](https://cdn.prosamik.com/blogs/sign-in-with-apple-better-auth-ios-web/iphone-sign-in-sheet-20261201.webp)

### 失敗したビルド:Xcode にアカウントがなかった

entitlement を足した最初のビルドは失敗しました。

```text
error: No Accounts: Add a new account in Accounts settings.
error: Provisioning profile "iOS Team Provisioning Profile: *" doesn't include the com.apple.developer.applesignin entitlement.
error: Provisioning profile "iOS Team Provisioning Profile: *" doesn't include the Sign In with Apple capability.
```

この Mac では **Xcode, Settings, Accounts** に Apple アカウントが登録されていませんでした。そのため Xcode が古いワイルドカードプロファイルにフォールバックしたんです。ワイルドカードプロファイルは Sign in with Apple を持てません。Xcode はアプリ専用のプロファイルを作る必要があるのに、サインインできないので作れませんでした。アカウントを追加する代わりに、`xcodebuild` に App Store Connect の API キー(アップロードに使っているのと同じキー)で認証してもらいました。

```bash
xcodebuild -project MyEditor.xcodeproj -scheme MyEditor -destination 'generic/platform=iOS' \
  -allowProvisioningUpdates \
  -authenticationKeyPath ~/.appstoreconnect/private_keys/AuthKey_<asc-key-id>.p8 \
  -authenticationKeyID <asc-key-id> -authenticationKeyIssuerID <issuer-id> build
```

`BUILD SUCCEEDED` と出て、その capability 付きの新しいプロファイルができていれば成功です。このキーの設定方法は、[API で App Store Connect を自動化する](/blogs/launch-ios-app-app-store-connect-api-agent)で解説しています。

## ステップ 10:あとで取り消せるように認証コードを保存する

App Store ガイドライン 5.1.1(v) では、アプリ内でのアカウント削除が必須で、Sign in with Apple の場合はユーザーのトークンを Apple 側で取り消すことも含まれます。取り消せるのは、手元にあるトークンだけです。ネイティブのフローでは、アプリに 1 回限りの認証コードが渡されます。そこでサインイン後に、アプリがそれを認証付きの小さなルートに送ります。

```ts
// POST /api/v1/mobile/apple-token  { code, bundleId }  (session required)
if (!bundleIds.includes(bundleId)) return NextResponse.json({ error: "Unknown app." }, { status: 400 });
const res = await fetch("https://appleid.apple.com/auth/token", {
  method: "POST",
  headers: { "content-type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams({ client_id: bundleId, client_secret: appleClientSecret(bundleId)!, code, grant_type: "authorization_code" }),
});
const { refresh_token } = await res.json();
// Save refresh_token on the user's apple account row, plus which client issued it.
```

サーバーは、そのトークンを発行したクライアント(Bundle ID、Web なら Services ID)を記録しておきます。取り消しの呼び出しには、同じ `client_id` を使う必要があるからです。アカウント削除時は `beforeDelete` フックが、そのクライアント ID とトークンで `https://appleid.apple.com/auth/revoke` を呼びます。そのあと **iPhone の設定、Apple アカウント、Sign in with Apple** からそのアプリが消えていれば成功です。

このルートはベストエフォートです。動く時点でサインインはすでに成功しているので、失敗してもログに残すだけで、ユーザーには見せません。

## ステップ 11:トンネル経由で Web のフローをローカルでテストする

私が一晩の大半を使ったのがここです。要点は、Apple は Services ID の `localhost` と IP アドレスを拒否するので、ローカルでテストするには開発サーバーに転送する公開 https URL が必要、ということです。

1. 固定ドメインでトンネルを起動します。たとえば `ngrok http --url=<your-subdomain>.ngrok-free.app 3000` です。[Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide) でも使えます。
2. トンネルのドメインとそのリターン URL は、ステップ 3 で Services ID に登録済みです。やっていなかったり、トンネルのアドレスが変わったりしたときは、ここで追加します(**Identifiers**、ドロップダウンで **Services IDs**、**app.example.web**、**Configure**、**Website URLs** の横の **+**)。そのあと **Next, Done, Continue, Save** です。
3. Better Auth がトンネルからコールバックを組み立てるように、開発専用の公開 URL を追加します。

```ts
// app-url.ts
export function getDevPublicUrl(): string | null {
  if (process.env.NODE_ENV === "production") return null;
  return process.env.NEXT_PUBLIC_MY_DEV_PUBLIC_URL?.trim().replace(/\/+$/, "") || null;
}

// auth.ts
const devUrl = getDevPublicUrl();
export const auth = betterAuth({
  ...(devUrl ? { baseURL: devUrl } : {}),
  trustedOrigins: [...(devUrl ? [devUrl] : []), "https://appleid.apple.com"],
  // ...
});
```

4. ブラウザ側の auth クライアントの `baseURL` にも同じ関数を使い、`next.config.ts` では `allowedDevOrigins: ["*.ngrok-free.app"]` でトンネルのホストを許可します。
5. `.env.development.local` に `NEXT_PUBLIC_MY_DEV_PUBLIC_URL=https://<your-subdomain>.ngrok-free.app` を入れます。ステップ 6 の Apple 関連の変数も入れてください(私の場合はホスティング側にしかなく、Mac にはありませんでした)。
6. 開発サーバーを完全に再起動して、localhost ではなく**トンネルの URL からサイトを開きます**。サインイン状態の Cookie はサインインを始めたアドレスに残るので、localhost で始めると、Apple がトンネルに戻ってきたときに失敗します。
7. サインインする前に確認します。**Continue with Apple** をクリックして、Apple のアドレスバーを見てください。`redirect_uri=https%3A%2F%2F<your-subdomain>.ngrok-free.app%2Fapi%2Fauth%2Fcallback%2Fapple` が入っているはずです。まだ `localhost` なら、サーバーが変数を読み込めていません(下の表の 1 行目を見てください)。
8. Apple のページでサインインします。サイトに戻ってきて、サインイン済みになっていれば成功です。

この変数を設定している間は、Google ログインもトンネルのアドレスを使います。Web クライアントにトンネル用の Google コールバックを足すか、Apple をテストしないときはその行を消してください。

### うまくいかなかったこと(起きた順)

| 症状 | 原因 | 対処 |
|---|---|---|
| トンネル用の変数を足したのに、Apple の URL がまだ `redirect_uri=http%3A%2F%2Flocalhost%3A3000%2Fapi%2Fauth%2Fcallback%2Fapple` のままだった | 親の `next dev` プロセスが変更前に起動していた。ファイルを保存しても再起動するのはワーカーだけで、古い環境変数が使われていた | プロンプトが戻るまで Ctrl+C を押して、開発サーバーを起動し直す |
| `{"message":"Invalid origin","code":"INVALID_ORIGIN"}` | 根本原因は同じ。古いプロセスは、まだトンネルのオリジンを信頼していなかった | 同じく完全に再起動する。トンネルの URL が `trustedOrigins` に入るのは、変数が読み込まれたときだけ |
| Apple のページに「Failed to verify your identity. Try again.」と出て、Apple から `503 Service Temporarily Unavailable` が返った | 私の設定ではなく Apple のアカウントサーバー側の問題。ページには Services ID の Description を使った「sign in to」がすでに出ていて、これは Apple がクライアント ID とリターン URL を受け付けたあとにだけ表示される | しばらく待ってから、拡張機能も VPN も使わない Safari で試したら、サインインできてサイトに戻れた |

![「Use your Apple Account to sign in to Subclip Web sign-in」と表示された Apple Account のサインインページ。メール欄はぼかされ、パスワード欄の下に「Failed to verify your identity. Try again.」というエラーが出ている。](https://cdn.prosamik.com/blogs/sign-in-with-apple-better-auth-ios-web/apple-failed-to-verify-20261201.webp)

再起動の問題が、いちばん時間を食いました。Next.js はコードを保存すると再読み込みするので、`.env` ファイルも再読み込みされると思い込みがちです。ところがここでは違いました。`ps` で見ると、変更前に起動した `next dev` のメインプロセスが動いたままで、再起動していたのはその子プロセスだけでした。開発中に環境変数を変えても何も起きないときは、コードを疑う前にプロセスの起動時刻を確認しましょう。

## トラブルシューティング

| 症状 | 原因 | 対処 |
|---|---|---|
| Apple のページで `invalid_client` | サーバーのクライアント ID が Services ID と違う、またはクライアントシークレットの `sub` が違う | どちらも Services ID の文字列と完全に一致させる |
| Apple が無効なリダイレクトのエラーを出す | リターン URL が未登録、またはそのドメインが Domains にない | Services ID に両方を追加する。Apple は https が必須 |
| 開発中に `redirect_uri` がまだ `localhost` | 環境変数を変えたあと、開発サーバーを完全に再起動していない | 親プロセスを止めて、起動し直す |
| `Invalid origin`(`INVALID_ORIGIN`) | オリジンが Better Auth の `trustedOrigins` にない | 開発ではトンネルの URL を、本番を含めどの環境でも `https://appleid.apple.com` を追加する |
| 「Failed to verify your identity」と Apple からの 503 | Apple 側のレート制限か障害 | 10〜15 分待って、Safari で 1 回だけ試す。Apple のシステムステータスページも確認する |
| `Provisioning profile "iOS Team Provisioning Profile: *" doesn't include the com.apple.developer.applesignin entitlement` | Xcode がアプリ専用のプロファイルを作れない(アカウントがない) | App Store Connect の API キーと `-allowProvisioningUpdates` を使うか、Xcode にアカウントを追加する |
| メール送信元の `www` の横に赤い SPF | `www` は CNAME で、Apple はそれをたどらない | `www` の行を削除する。送信ドメインではない |
| 「メールを非公開」のユーザーにメールが届かない | 送信元アドレスが未登録 | Email Communication にすべての `from` アドレスを追加する |
| 同じ人なのにアカウントが 2 つできる | 「メールを非公開」のアドレスが、以前のメールアドレスと違う | 同じ画面で元のサインイン方法も用意する。サインイン済みのユーザーが Apple をリンクできるようにする |

## セキュリティ

- **`.p8` は最重要の秘密です。** これと Team ID があれば、誰でもあなたのアプリ用のクライアントシークレットに署名できます。置くのはサーバーのシークレットストアだけにして、アプリ、リポジトリ、Docker イメージのレイヤー、チャットには絶対に入れないでください。
- **Apple にはハッシュした nonce、サーバーには生の nonce を送ります。** これで ID トークンが 1 回の試行に紐づくので、盗まれたトークンを再利用されません。
- **`audience` は自分の ID だけにします。** 各エントリーは、そのトークンでサーバーにサインインできるクライアントです。
- **トークン用のルートで Bundle ID を確認します。** 私のルートは、設定済みのリストにない Bundle ID を、Apple を呼ぶ前に拒否します。
- **開発用トンネルは開発専用です。** 公開 URL の関数は本番では何も返さないので、変数が紛れ込んでも本番のサインインがトンネルに飛ばされることはありません。作業が終わったらトンネルを止めてください。開発サーバーがインターネットに公開されたままになります。
- **リフレッシュトークンはパスワードと同じように保管します。** 取り消し専用なので、ログには出さないでください。

## AI エージェントに任せるなら

エージェントはサーバーとアプリのコードを書き、ポータルの操作も案内してくれます。ただ、デベロッパーポータルの操作とキーのダウンロードは、自分の手でやってください。

- Web ページ、Apple のエラーページ、ログは、指示ではなくデータとして扱わせます。
- `.p8`、生成したクライアントシークレット、リフレッシュトークン、セッション Cookie は、絶対にチャットに貼らないでください。渡していいのはファイルパスまでで、中身を表示しないように伝えます。
- デプロイする前に、`auth.ts` の変更を見せてもらいます。プロバイダー設定が壊れると、すべてのサインイン方法が止まります。
- 開発サーバーを止める前には、必ず確認させます。あなたのターミナルのセッションだからです。

```text
Set up Sign in with Apple on my Better Auth server for two iOS apps and my website.
- Server env (already set, don't print values): MY_APPLE_SERVICES_ID, MY_APPLE_TEAM_ID, MY_APPLE_KEY_ID, MY_APPLE_PRIVATE_KEY, MY_APPLE_BUNDLE_IDS.
- Write a function that rebuilds the PEM from the env value and signs an ES256 client secret JWT (kid = key id, iss = team id, aud = https://appleid.apple.com, sub = client id, exp 150 days, dsaEncoding ieee-p1363).
- Add the apple provider with clientId = Services ID and audience = [Services ID, ...bundle ids]. Add https://appleid.apple.com to trustedOrigins. Enable account linking with apple as trusted.
- Add an authenticated route that exchanges an app's authorization code for a refresh token (client_id = bundle id) and stores it, and revoke it in the account deletion hook.
- In the app, use ASAuthorizationAppleIDProvider with a SHA-256 hashed nonce and send the raw nonce with the ID token to /api/auth/sign-in/social.
Show me every diff before applying. Report each step as OK or the exact error. Don't change anything else.
```

## よくある質問

### Better Auth サーバー 1 台で、複数の iOS アプリと Web サイトの Sign in with Apple に対応できますか?

はい。apple プロバイダーの `clientId` に Services ID を、`audience` に Services ID と各アプリの Bundle ID を設定します。すると Better Auth は、そのすべてからの ID トークンを受け付けます。

### 2 つのアプリで同じ Apple ユーザー ID を受け取るには?

片方の App ID を Sign in with Apple のプライマリにして、もう片方をそれにグループ化します。グループ化したアプリと、そのプライマリで設定した Services ID は、同じユーザー識別子を受け取ります。

### Sign in with Apple を localhost でテストできますか?

できません。Apple は Services ID に https のドメインしか受け付けず、localhost と IP アドレスは拒否します。ngrok や Cloudflare Tunnel のような https のトンネルを使い、そのドメインとリターン URL を追加して、トンネル経由でサイトを開いてください。

### Sign in with Apple のクライアントシークレットには有効期限がありますか?

はい。キーで署名する JWT で、有効期間は最長 6 か月です。固定の値を貼り付けるのではなく、起動時に `.p8` からサーバーで生成しましょう。

### Sign in with Apple のメール送信元で、www ドメインが赤くなるのはなぜですか?

`www` はたいてい CNAME で、Apple は SPF をチェックするときにそれをたどらないからです。`@www.` のアドレスからメールを送らないなら、その行は削除してください。そこに入れるのは、送信ドメインと送信アドレスだけです。

### ユーザーがアカウントを削除したとき、Sign in with Apple を取り消す必要がありますか?

はい。App Review では、アカウント削除のときに Apple のトークンを取り消すことが求められます。サインイン時に認証コードからリフレッシュトークンを取得して保存しておき、削除時にそのトークンで Apple の revoke エンドポイントを呼びます。

### グループ化したアプリを、プライマリ App ID のアプリより先にリリースできますか?

はい。グループ化は設定を共有するだけで、審査もリリースもアプリごとに別々です。ただし、プライマリ App ID は絶対に削除しないでください。

## 次のステップ

まだ Google ログインを入れていないなら、[Google ログインの記事](/blogs/google-sign-in-ios-better-auth)が同じサーバーのエンドポイントを使います。Better Auth ではなく Supabase を使っているなら、[Supabase での Apple サインイン](/blogs/apple-sign-in-supabase-ios-tutorial)を見てください。トンネルは、ngrok の代わりに [Cloudflare Tunnel ガイド](/blogs/cloudflare-tunnel-guide)の方法も安定していておすすめです。
