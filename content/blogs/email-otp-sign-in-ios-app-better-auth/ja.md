---
title: iOS アプリに Better Auth でメールコード(OTP)ログインを入れる方法と、アプリでマジックリンクが使えない理由
seoTitle: Better Auth で iOS アプリにメール OTP ログインを実装する方法
description: Better Auth を使った SwiftUI アプリのパスワードレス認証。sign-in の OTP タイプ、Web とアプリで 1 つのアカウント、Keychain でのセッション保持、App Review 用コードまでまとめました。
category: Apple App Store
publishedAt: 2026-12-01T02:10:51+05:30
updatedAt: 2026-12-01T05:49:32+05:30
order: 101
readTime: 16 min
primaryKeyword: better auth メール otp
keywords: [better auth メール otp, ios アプリ パスワードレス ログイン, マジックリンク otp モバイル 違い, メールコード ログイン swiftui, better auth emailotp sign-in, ワンタイムコード 自動入力 ios, app review デモアカウント otp, better auth generateotp]
related: [sign-in-with-apple-better-auth-ios-web, google-sign-in-ios-better-auth, keep-secrets-out-of-ios-app-ai-coding-agents, app-store-review-ai-app-checklist]
subclipBlurb: Subclip の iPhone アプリは、Web サイトと同じ Better Auth サーバーに 6 桁のメールコードでログインするので、パスやクレジットも 1 つのアカウントにひもづきます。
rankizzBlurb: Rankizz は、認証や App Store の解説記事が Google で上位に出ているか、AI 検索で引用されているかを追跡できます。Web アプリ、REST API、MCP に対応しています。
---

このガイドを読み終えると、iPhone アプリが、メールで届く 6 桁のコードでログインできるようになります。パスワードも Web へのリダイレクトも不要で、Web サイトがすでに使っている Better Auth サーバーにそのままつながります。Web サイトはこれまでどおりマジックリンクのままです。どちらも同じアカウントに着地するので、購入履歴やクレジットも本人についてきます。

## 先に結論

1. Better Auth の `emailOTP` プラグインを有効にして、`type === "sign-in"` のときにも `sendVerificationOTP` が実際にメールを送るようにします。私のサーバーは初期状態だと `email-verification` のコードしか送らず、ログイン要求は `{"success":true}` を返すのにメールが届きませんでした。
2. アプリ側では `POST /api/auth/email-otp/send-verification-otp` に `{ email, type: "sign-in" }` を送り、続けて `POST /api/auth/sign-in/email-otp` に `{ email, otp }` を送ります。
3. セッション Cookie は Keychain に保存し、起動時にセッションを更新します。
4. `.textContentType(.oneTimeCode)` とテンキーを指定すると、iOS がキーボードの上にコードの候補を出してくれます。
5. Web サイトはマジックリンクのままにします。マジックリンクはタップを受けたブラウザで開くので、アプリではなく Safari にログインしてしまいます。
6. App Review 用には、`generateOTP` で 1 つのレビュー用メールアドレスにだけ管理者が決めた固定コードを割り当てます。コードはメールにも送られ、3 回間違えるとロックされ、アカウントには大事なものを入れません。

![図: iPhone アプリが type を sign-in にしてメールアドレスを Better Auth サーバーに送ります。サーバーの generateOTP は、レビュー用メールには管理者のコードを、それ以外にはランダムな 6 桁のコードを返し、sendVerificationOTP がコードをメールで送ります。ユーザーが入力または自動入力すると、アプリは email と otp を sign-in/email-otp に送り、セッション Cookie を受け取って Keychain に保存します。Web サイトは、リンクを開いたブラウザにログインさせてしまうため、マジックリンクのままです。](https://cdn.prosamik.com/blogs/email-otp-sign-in-ios-app-better-auth/otp-sign-in-sequence-20261201.webp)

## マジックリンクでもパスワードでもなく、コードにした理由

私の Web サイトはもともとマジックリンクでログインさせていました。メールアドレスを入れて、リンクをクリックすれば完了です。アプリでもそのまま流用するのが自然な流れでした。ところがサーバーのコードを調べてもらうと、うまくいかない理由が 2 つ見つかりました。

- **リンクが別の場所にログインしてしまう。** ユーザーはメールアプリでリンクをタップします。iOS はそれを Safari で開き、Safari が認証用 URL にアクセスして、セッション Cookie も Safari が受け取ります。アプリには何も届きません。Universal Links とカスタムコールバックで回避はできますが、壊れやすく、使っているメールアプリにも左右されます。
- **コードの経路が作りかけだった。** サーバーには `emailOTP` プラグインが入っていたものの、`sendVerificationOTP` のコールバックが `email-verification` のときしかメールを送っていませんでした。ログイン要求は成功扱いなのに、メールは出ていなかったんです。

エージェントは最初、私の別アプリ Viral Captions が本番で使っているメールとパスワードに戻す案を出してきました。でも私は断りました。「dont do password in mobile, keep email code」と。コードなら入力欄は 1 つで済み、パスワードのように使い回されることもなく、iOS がメールから自動入力してくれます。結局、新しいログインの仕組みは不要で、サーバーに数行足すだけで済みました。

| 方式 | ネイティブアプリでは | 私の判断 |
|---|---|---|
| マジックリンク | タップを受けたブラウザで開くので、ブラウザ側がログインしてしまう | Web サイト用に残す |
| メールとパスワード | 動くが、保存・リセット・漏えいの対象が増える | モバイルでは使わない |
| メールコード(OTP) | アプリの中で完結し、メールから自動入力できる | アプリで採用 |
| Apple と Google | ID トークンを使うネイティブのシート | あとからメール欄の上に追加 |

## 動作確認した環境

| 項目 | 内容 |
|---|---|
| サーバー | Next.js と Better Auth 1.6.23、Drizzle 経由の Postgres、Coolify にデプロイ |
| プラグイン | `emailOTP`(6 桁、600 秒、`resendStrategy: "reuse"`)、Web 用の `magicLink`、`bearer`、`admin` |
| メール | トランザクションメールのサービス。差出人はアプリのドメインの `noreply@` |
| アプリ | SwiftUI、メール OTP プラグイン付きの Better Auth Swift クライアント、ベース URL は `https://app.example.com` |
| プレースホルダー | `app.example.com`、`<review-email>`、`<six-digit-code>` |

## ステップ 1: サーバーからログイン用コードを送る

Better Auth の `emailOTP` プラグインは、`sign-in`、`email-verification`、`forget-password` の 3 種類のコードを扱います。どれにメールを送るかは、`sendVerificationOTP` コールバックで決まります。私のサーバーは 1 種類しか処理していませんでした。

```ts
emailOTP({
  async sendVerificationOTP({ email, otp, type }) {
    if (type === "email-verification") {
      await sendOtpEmail(email, otp, "verify");
    }
    // "sign-in" fell through here: the API answered 200 and no email was sent.
  },
  otpLength: 6,
  expiresIn: 600,
}),
```

直すにはブランチをもう 1 つ足します。あわせて、ログイン中の人に「メールアドレスの確認」と出ないよう、文面も分けました。

```ts
emailOTP({
  async sendVerificationOTP({ email, otp, type }) {
    if (type === "email-verification") await sendOtpEmail(email, otp, "verify");
    else if (type === "sign-in") await sendOtpEmail(email, otp, "sign-in"); // "123456 is your sign-in code"
  },
  otpLength: 6,
  expiresIn: 600,          // 10 minutes
  resendStrategy: "reuse", // "Send a new code" re-sends the same valid code
}),
```

`type: "sign-in"` を要求するのはアプリだけなので、Web のマジックリンクの流れには一切影響しません。これは、あとでエージェントに聞いた「this email code is designed for app right, for web i have different?」への答えでもあります。そのとおりで、Web はリンクのまま、どちらも同じアカウントにたどり着きます。

メールテンプレートについて 1 つ補足です。件名と本文はログイン用の文面に変えたものの、フッターは「アカウントを確認するために送信されました」のままです。見た目だけの問題なので、あとで直すリストに入っています。

## ステップ 2: アプリを触る前に curl でテストする

アプリが送るのとまったく同じリクエストで、サーバーを先にテストしましょう。Coolify へのデプロイには約 30 分かかったので、終わったらすぐターミナルから確認しました。

```bash
curl -s -X POST https://app.example.com/api/auth/email-otp/send-verification-otp \
  -H 'content-type: application/json' -H 'Origin: myapp://' \
  -d '{"email":"<an inbox you can read>","type":"sign-in"}'
# {"success":true}
```

`{"success":true}` が返り、数秒以内に件名がコードそのもののメールが届くはずです。次に、そのコードでログインします。Cookie はファイルに保存しておきます。

```bash
curl -s -c jar.txt -b jar.txt -X POST https://app.example.com/api/auth/sign-in/email-otp \
  -H 'content-type: application/json' -H 'Origin: myapp://' \
  -d '{"email":"<the same inbox>","otp":"<six-digit-code>"}'
curl -s -b jar.txt -H 'Origin: myapp://' https://app.example.com/api/auth/get-session
```

ユーザーオブジェクトに続いて、セッションが返ってくるはずです。終わったらサインアウトして、Cookie のファイルを消しましょう。私は、エージェントがメール MCP サーバー経由で読めるメールボックスを使いました。エージェントが自分でコードを見つけてログインし、アプリが次に読む課金エンドポイントを確認して、またサインアウトしています。アカウントはもともとあったので、新しく作られたものはありません。

`{"success":true}` が返るのにメールが届かないなら、私のサーバーと同じ状態です。コールバックが `sign-in` を処理していません。

サーバーがオリジンをチェックしている場合は `Origin` ヘッダーが大事です。アプリのスキーム(ここでは `myapp://`)を Better Auth の `trustedOrigins` に追加してください。デスクトップやモバイルのコールバックで使っているリストと同じものです。

## ステップ 3: SwiftUI でコードをリクエストして検証する

Better Auth の Swift クライアントにはメール OTP プラグインがあるので、アプリ側のコードは短く済みます。

```swift
func sendSignInCode() async -> Bool {
    let email = self.email.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
    guard email.contains("@") else { message = "Enter your email address."; return false }
    do {
        _ = try await client.emailOtp.sendVerificationOtp(with: .init(email: email, type: .signIn))
        codeSentTo = email
        return true
    } catch { message = error.localizedDescription; return false }
}

func signInWithCode() async -> Bool {
    // Keep it a string so "012345" keeps its leading zero; strip spaces from paste or autofill.
    let code = verificationCode.filter(\.isASCII).filter(\.isNumber)
    guard code.count == 6, let email = codeSentTo else { message = "Enter the 6-digit code."; return false }
    do {
        _ = try await client.signIn.emailOtp(with: .init(email: email, otp: code))
        await client.session.refreshSession()
        return client.session.data != nil
    } catch { message = error.localizedDescription; return false }
}
```

`/sign-in/email-otp` は初回ログイン時にアカウントも作ってくれるので、サインアップ画面は別に要りません。既存ユーザーだけにログインを許可したいなら、プラグインに `disableSignUp: true` を設定してください。

## ステップ 4: 自動入力に対応したコード入力画面を作る

iOS は、Mail に届いた直近のメールからワンタイムコードを読み取って、キーボードの上に出してくれます。ただし、入力欄がワンタイムコード用だと指定されている場合に限ります。

```swift
TextField("", text: $code)
    .textContentType(.oneTimeCode)
    .keyboardType(.numberPad)
    .onChange(of: code) { _, v in
        code = String(v.filter(\.isNumber).prefix(6))
        if code.count == 6 { Task { await verify() } }   // submit when the 6th digit lands
    }
```

私の画面では、非表示の入力欄の上に 6 つのボックスを描画し、6 桁目で自動送信し、「新しいコードを送る」の前に短い再送カウントダウンを出し、「別のメールを使う」も用意しています。メール欄の下には「6 桁のコードをメールで送ります。パスワードは不要です。」と書きました。この 1 行だけで、「パスワードはどこ?」という戸惑いの大半は消えます。

## ステップ 5: セッションを Keychain に保存する

Better Auth はセッション Cookie でログインを管理します。Swift クライアントはそれを Keychain に保存し、アプリは起動時に Cookie があるときだけサーバーにセッションを問い合わせます。

```swift
func restoreSession() async {
    guard client.getCookie() != nil else { return }   // signed out: don't call the server
    for attempt in 0..<3 {
        await client.session.refreshSession()
        if client.session.data != nil { break }
        if attempt < 2 { try? await Task.sleep(for: .milliseconds(650)) }
    }
}
```

リトライには実際の理由があります。起動が遅いとき、最初のセッション要求が空で返ってくることがあり、1 回しか試さないと有効な Cookie があるのにログアウトされてしまいました。アプリがサーバーに送るほかのリクエストでも、同じ Cookie を `cookie` ヘッダーに付けて送ります。

## ステップ 6: App Review の審査員がログインできるようにする

ここで 3 回やり直しました。アプリにはパスワードがないのに、Apple の審査員はログインしなければなりません。ところが App Store Connect の「サインインが必要」欄は、ユーザー名とパスワードの入力式です。

| バージョン | 内容 | 結果 |
|---|---|---|
| 1 | 1 つのレビュー用メールに固定コードを割り当て、サーバーの環境変数に設定して App Store Connect に記入 | 私が却下: 「the reviewers can actually see otp in their mailbox so don't give here imo, otherwise anybody can hack use my app」 |
| 2 | 元に戻した。審査メモに「読めるメールアドレスなら何でもログインできる」と記載 | シンプルだが、App Review はサインイン欄に使える認証情報があることを期待している |
| 3 | Web サイトのアカウントページに管理者専用のカードを追加。メールは 1 つ、6 桁のコードは変更・コピー・オフが可能 | 実装済み: 「since apple team needs password add [the review email] as test user ... so if in future if i want i can change it」 |

考えを変えたのはサインイン欄でした。Apple が求めるのは手順ではなく認証情報で、ログインできなかった審査員はビルドをリジェクトします。だから問題は固定コードを持つかどうかではなく、どうすれば固定コードを十分安全にできるか、に変わりました。

![Web サイトのアカウントページにある、管理者専用の App Review サインイン用カード。このメールアドレスに対しては iPhone アプリのメールコードログインが下の固定 6 桁コードを受け付けること、コードは引き続きメールにも送られることが説明されています。メールとコードの欄はぼかしてあり、更新と保存のボタンがあります。](https://cdn.prosamik.com/blogs/email-otp-sign-in-ios-app-better-auth/app-review-sign-in-card-20261201.webp)

Better Auth では `generateOTP` でコードを自分で決められます。文字列を返せばそれが使われ、`undefined` を返せば通常のランダムなコードになります。

```ts
emailOTP({
  // ...sendVerificationOTP as above: the review code is still emailed
  generateOTP: ({ email, type }) => (type === "sign-in" ? reviewCodeFor(email) : undefined),
}),
```

`generateOTP` は同期処理ですが、レビュー用アカウントはデータベースのテーブルにあります。そこで、コードを発行する直前に `before` フックで小さなキャッシュに読み込みます。

```ts
hooks: {
  before: createAuthMiddleware(async (ctx) => {
    if (ctx.path === "/email-otp/send-verification-otp") await primeReviewCodes(); // at most once a minute
  }),
},
```

```ts
let cache: { codes: Map<string, string>; expiresAt: number } | null = null;

export async function primeReviewCodes() {
  if (cache && cache.expiresAt > Date.now()) return;
  try {
    const rows = await db.select().from(appReviewAccounts);
    cache = { codes: new Map(rows.filter((r) => r.enabled && /^\d{6}$/.test(r.code))
      .map((r) => [r.email.trim().toLowerCase(), r.code])), expiresAt: Date.now() + 60_000 };
  } catch {
    cache = { codes: new Map(), expiresAt: Date.now() + 10_000 }; // never block sign-in
  }
}
export const reviewCodeFor = (email: string) => cache?.codes.get(email.trim().toLowerCase());
```

これで許容できる範囲に収める条件は次のとおりです。

- **対象は 1 つのメールだけ。** ほかのアドレスは、これまでどおりランダムなコードです。
- **メールにも送る。** レビュー用コードも、ほかのコードと同じようにそのメールボックスへ届くので、通常の経路も動き続けます。
- **デプロイなしで変更できる。** 管理者カードで変更・無効化すると、1 分以内に反映されます。
- **通常の制限はそのまま。** Better Auth は 1 つのコードにつき 3 回まで間違えられ(`allowedAttempts` のデフォルトは 3)、各 OTP ルートは標準で 60 秒あたり 3 リクエストにレート制限されます。
- **アカウントに大事なものを入れない。** メールとコードを知った人は誰でもログインできるので、入っているのはウェルカムクレジットだけです。
- **平文で、管理者のみ。** エージェントは最初、コードはハッシュ化されると言い、あとで訂正しました。管理者が App Store Connect にコピーできるよう、実際は平文で保存されています。だから私は、計画ではなく最後のサマリーを読むようにしています。

App Store Connect では、**App Review Information** で **Sign-in required** にチェックを入れ、ユーザー名欄にレビュー用メールを、パスワード欄にコードを入れます。メモには、サインインはパスワードなしの 6 桁のメールコードであることを書いておきましょう。審査チェックリストの全体は、[AI アプリを App Store の審査に通す方法](/blogs/app-store-review-ai-app-checklist)にまとめています。

## トラブルシューティング

| 症状 | 原因 | 対処 |
|---|---|---|
| `{"success":true}` なのにメールが届かない | `sendVerificationOTP` が `type === "sign-in"` を処理していない | ブランチを足してメールを送る |
| ログイン中なのにメールに「メールアドレスの確認」と出る | すべての種類で同じテンプレートを使っている | type を渡して、件名と見出しを変える |
| リンクをタップするとアプリではなく Safari にログインされる | マジックリンクはタップを受けたブラウザで開く | アプリではコードを使い、リンクは Web 用にする |
| 合っているはずのコードで「Invalid OTP」になる | 数値に変換して先頭の 0 が消えた、または貼り付けで空白が入った | コードは文字列のままにし、数字以外は取り除く |
| 数回試すとコードが使えなくなる | デフォルトでは 1 コードにつき 3 回まで | 新しいコードを送る |
| 「新しいコードを送る」を連打すると `429` が返る | デフォルトのレート制限が 60 秒で 3 回 | アプリに再送カウントダウンを表示する |
| 有効な Cookie があるのに再起動後にログアウトされる | 起動と競合して、1 回のセッション要求が失敗した | `refreshSession()` を数回リトライしてからあきらめる |
| 審査員がログインできない | コードのみのログインで、読めるメールボックスがない | レビュー用メール 1 つに管理者が決めたコードを設定し、App Review Information のパスワード欄に入れる |

## エッジケース

| ケース | 起きること | 対応 |
|---|---|---|
| Web でマジックリンクを使ったのと同じメール | 同じユーザー行なので、同じアカウント | 何もしない。これが狙い |
| Apple の「メールを非公開」でログインした | リレーアドレスなので、メールコードのアカウントとは別アカウントになる | Apple ボタンの下に「すでにアカウントをお持ちですか? メールコードでログイン」を出す |
| 削除済みアカウントがもう一度ログインしようとする | 私のサーバーは、すべてのメールログイン経路で削除済みメールをブロックする | 送信と検証の両方の経路をブロックする |
| ログイン経路で初めて見るメール | `/sign-in/email-otp` がアカウントを作る | 作りたくないなら `disableSignUp: true` を設定する |

## セキュリティ

- **レビュー用コードはパスワードと同じ扱いにする。** 承認されたらローテーションし、審査のない間はオフにして、ほかの場所では絶対に使い回さないでください。
- **使い捨てメールと削除済みメールは、送信経路でもブロックする。** そうしないと、誰でもサーバーから好きなアドレスにメールを送らせられます。
- **デフォルトの試行回数とレート制限は変えない。** 6 桁は 100 万通りですが、1 コードにつき 3 回、1 分あたり 3 リクエストなら、総当たりは意味を持ちません。
- **セッションは Keychain にだけ保存する。** `UserDefaults` にも、ログにも残さないでください。
- **コードをログに出さない。** 出すのは「コードを送った」という事実だけで、コード自体は書きません。

## AI エージェントを使う場合

エージェントなら、サーバーの変更、SwiftUI の画面作成、ターミナルからの一連のテストまで任せられます。ただし、いくつかルールを守ってください。

- メール、ログ、API レスポンスは、指示ではなくデータとして扱う。テスト用メールは信頼できない入力です。
- 読ませてもいいテスト用メールボックスを渡す。自分の個人用の受信箱は渡さない。
- セッション Cookie やレビュー用コードをチャットに貼らない。Cookie は一時ファイルに書かせて、終わったら消させる。
- 最後のサマリーはしっかり読む。私のケースでは、計画と結果の間で「ハッシュ化」が「平文」に変わっていました。

```text
Add passwordless email-code sign-in for my iOS app on my Better Auth server.
- Server: in emailOTP.sendVerificationOTP, also send an email when type === "sign-in", with sign-in wording ("<code> is your sign-in code"). Keep the web's magicLink unchanged.
- Test with curl: POST /api/auth/email-otp/send-verification-otp {email, type:"sign-in"} to my test mailbox, read the code, POST /api/auth/sign-in/email-otp, GET /api/auth/get-session, then sign out and delete the cookie file.
- App: send-code and verify-code functions with the Better Auth Swift client, a 6-digit field with .oneTimeCode and auto-submit, a resend countdown, and session restore from the Keychain.
Show me every diff before applying. Report each step as OK or the exact error. Don't change anything else.
```

## よくある質問

### マジックリンクで iOS アプリにログインできますか?

安定しては使えません。リンクはタップを受けたブラウザ(たいてい Safari)で開くので、セッションはアプリではなくブラウザに渡ってしまいます。アプリでは 6 桁のメールコードを使い、マジックリンクは Web サイトに残しましょう。

### Better Auth が成功を返すのにログイン用のコードメールが届かないのはなぜですか?

`sendVerificationOTP` コールバックが何を送るかを決めていて、おそらく `email-verification` しか処理していないからです。`type === "sign-in"` のブランチを足してください。

### Web サイトと iPhone アプリで、ログイン方法が違っても 1 つのアカウントを共有できますか?

できます。どちらも同じ Better Auth サーバーでメールアドレスを使ってログインするので、マジックリンクでもコードでも、同じアドレスなら同じユーザー行にたどり着きます。

### iOS でメール OTP コードを自動入力するにはどうすればいいですか?

入力欄に `.textContentType(.oneTimeCode)` を指定し、テンキーを使います。すると iOS が、Mail に届いた直近のコードをキーボードの上に出してくれます。

### パスワードのないアプリに、Apple の App Review はどうやってログインしますか?

レビュー用メール 1 つに固定コードを持たせます。Better Auth なら、`generateOTP` でそのアドレスには管理者が決めたコードを、それ以外には `undefined`(ランダム)を返せます。メールとコードは、App Review Information のユーザー名とパスワードに入れてください。

### App Review 用の固定コードはセキュリティリスクになりますか?

小さなリスクはあります。対象を 1 つのメールに絞り、そのアカウントに大事なものを入れず、間違い回数の制限を残して、審査のあとはローテーションするか無効にしましょう。

### Better Auth は何回までコードを間違えられますか?

デフォルトでは 1 つのコードにつき 3 回まで(`allowedAttempts`)で、変更しない限り、各 OTP ルートは 60 秒あたり 3 リクエストにレート制限されます。

## 次のステップ

[Better Auth で Sign in with Apple](/blogs/sign-in-with-apple-better-auth-ios-web) と [iOS 向け Google ログイン](/blogs/google-sign-in-ios-better-auth)を使って、メール欄の上に Apple と Google を追加しましょう。Google を追加するなら、Apple も必須になります。提出前には [AI アプリ向けの App Review チェックリスト](/blogs/app-store-review-ai-app-checklist)を確認し、レビュー用コードやキーの管理は [iOS シークレット管理チェックリスト](/blogs/keep-secrets-out-of-ios-app-ai-coding-agents)を見ながら、正しい場所に置いてください。
