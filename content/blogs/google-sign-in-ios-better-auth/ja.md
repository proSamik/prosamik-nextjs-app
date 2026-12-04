---
title: iOS アプリに Better Auth で Google ログインを追加する方法(ネイティブ ID トークン、Google SDK なし)
seoTitle: Better Auth で iOS に Google ログインを追加する方法(SDK なし)
description: Better Auth と SwiftUI で Google ログインを実装します。iOS 用 OAuth クライアント、ASWebAuthenticationSession の PKCE、ID トークンでのサインイン、複数アプリを 1 つのサーバーで扱う方法まで解説。
category: Apple App Store
publishedAt: 2026-12-01T02:11:12+05:30
updatedAt: 2026-12-01T02:11:12+05:30
order: 87
readTime: 15 min
primaryKeyword: Google ログイン iOS Better Auth
keywords: [better auth google ログイン ios, better auth id token, google oauth ios pkce, aswebauthenticationsession google, google ログイン sdk なし, better auth 複数 client id, google ios クライアント id, better auth swift]
related: [sign-in-with-apple-better-auth-ios-web, google-sign-in-supabase-ios-tutorial, apple-sign-in-supabase-ios-tutorial, publish-ios-app-app-store-step-by-step]
subclipBlurb: Subclip の iPhone アプリは、Google、Apple、メールコードのどれでログインしても Web サイトと同じ Better Auth サーバーにつながるので、パスやプロジェクトがアカウントに紐づいて引き継がれます。
rankizzBlurb: Rankizz は、iOS や認証のハウツー記事が Google で上位に出ているか、AI 検索に引用されているかを追跡できます。Web アプリ、REST API、MCP に対応しています。
---

このガイドを終えると、SwiftUI アプリに「Google で続ける」ボタンが付き、Web サイトと同じ Better Auth アカウントでログインできるようになります。アプリはシステムのブラウザシートで PKCE 付きの標準的な Google OAuth フローを実行し、ID トークンを受け取って Better Auth に渡します。Google Sign-In SDK も、アプリ内のクライアントシークレットも不要です。しかも、1 つのサーバーで複数の iPhone アプリのトークンをまとめて受け付けられます。

## 先に結論

1. Google Cloud Console では、Web サイトで使っている既存の **Web** OAuth クライアントはそのまま残し、アプリごとに **iOS** OAuth クライアントを 1 つずつ作ります。バンドル ID と Apple の Team ID を指定します。iOS クライアントにシークレットはありません。
2. サーバー側では、Better Auth の Google プロバイダーにすべてのクライアント ID を配列で渡します。`clientId: [webClientId, ...iosClientIds]` です。これで、audience がどれかに一致する ID トークンを Better Auth が受け付けます。
3. アプリでは、`ASWebAuthenticationSession` で `accounts.google.com/o/oauth2/v2/auth` を開きます。PKCE、`state`、`nonce` を付け、リダイレクト URI は `com.googleusercontent.apps.<id>:/oauthredirect`(クライアント ID を逆順にしたもの)にします。
4. 戻ってきた code を、コードベリファイアと一緒に `oauth2.googleapis.com/token` で交換します。`id_token` が手に入ります。
5. `{ provider: "google", idToken: { token, nonce } }` を `POST /api/auth/sign-in/social` に送ります。アカウントリンクを有効にして Google を信頼済みプロバイダーにしておくと、同じメールアドレスなら同じアカウントにログインできます。

## なぜ Google SDK を使わないのか

Google の iOS SDK でも問題なく動きますし、この記事の Supabase 版では SDK を使っています([Supabase で Google ログイン](/blogs/google-sign-in-supabase-ios-tutorial))。今回は次の 3 つの理由で使いませんでした。

- **フローが小さいから。** authorize URL を 1 つ作り、トークンリクエストを 1 回送り、サーバーに POST を 1 回送るだけです。`AuthenticationServices` と `CryptoKit` を使って Swift で 60 行ほどに収まります。
- **パッケージの追加も Info.plist の URL タイプも不要だから。** `ASWebAuthenticationSession` がコールバックのスキームを自分で受け取るので、逆順のクライアント ID を URL タイプとして登録する必要がありません。
- **Apple と同じ形だから。** Apple でサインインも、最後は ID トークンと nonce です。どちらのプロバイダーも、アプリ側は 1 つの関数、サーバー側は 1 つのエンドポイントで済みます。

全体の流れはこうなります。

![図:iPhone アプリが ASWebAuthenticationSession で PKCE のコードチャレンジ付きの Google OAuth を開き、逆順クライアント ID のスキームで code を受け取ります。その code と verifier を Google のトークンエンドポイントで id_token に交換し、id_token と nonce を Better Auth の sign-in/social エンドポイントに POST します。サーバーは audience を Web クライアントとすべての iOS クライアントに照らして検証します。Web サイトは従来どおり /api/auth/callback/google へのリダイレクトを使います。](https://cdn.prosamik.com/blogs/google-sign-in-ios-better-auth/google-native-flow-diagram-20261201.webp)

## 検証した環境

| 項目 | 内容 |
|---|---|
| サーバー | Next.js アプリ。Better Auth 1.6.23、Drizzle 経由の Postgres、Coolify にデプロイ |
| アプリ | SwiftUI アプリが 2 つ。iOS 17 以上、xcodegen でビルド。バンドル ID は `app.example.editor` と `app.example.captions` のような形 |
| Swift 認証クライアント | [better-auth-swift](https://github.com/proSamik/better-auth-swift)。コミュニティ製の [BetterAuthSwift](https://github.com/ouwargui/BetterAuthSwift) クライアントを自分でフォークしたものです(HTTP クライアントなら何でも使えます。ステップ 5 を参照) |
| Google プロジェクト | 既存の Web クライアントと同じ Google Cloud プロジェクト |
| プレースホルダー | `<team-id>`、`<web-client-id>`、`<ios-client-id>`、`app.example.com` |

## ステップ 1:Web クライアントはそのまま、アプリごとに iOS クライアントを追加する

Web サイトの「Google で続ける」に使っている Web クライアントは、一切変更しません。同じプロジェクトの中に iOS クライアントを追加すれば、同意画面もブランドもすべてのクライアントで共通になります。

1. Web クライアントがあるプロジェクトで、**Google Cloud Console の「API とサービス」、「認証情報」**を開きます。
2. **「認証情報を作成」、「OAuth クライアント ID」**をクリックし、アプリケーションの種類に **iOS** を選びます。
3. 名前(例:「My Editor iOS」)、**バンドル ID**(`app.example.editor`)、**チーム ID**(`<team-id>`。Apple Developer アカウントの Membership ページにあります)を入力します。App Store ID は、アプリを公開するまで空のままで大丈夫です。
4. **「作成」**をクリックします。`.apps.googleusercontent.com` で終わる**クライアント ID** と、`com.googleusercontent.apps.` で始まる **iOS URL スキーム**が表示されます。
5. ほかのアプリも、それぞれのバンドル ID で同じ手順を繰り返します。

認証情報の一覧に、Web クライアントが 1 つと、アプリごとの iOS クライアントが並んでいれば OK です。同意画面がまだ「テスト」のままなら、**「本番環境」**に切り替えてください。スコープが `openid`、`email`、`profile` だけなら、Google のセキュリティ審査は求められません。

iOS のクライアント ID と URL スキームはシークレットではありません。アプリに同梱されます。Web クライアントのシークレットだけは、サーバーの中にとどめてください。

## ステップ 2:Better Auth で複数の audience を受け付ける

ID トークンは、`aud` クレームに「誰に向けて発行したか」を持っています。Web サイトから来るトークンには Web クライアント ID が入り、各 iPhone アプリから来るトークンにはそのアプリの iOS クライアント ID が入ります。Better Auth の Google プロバイダーは `clientId` に配列を渡せて、そのすべてに対してトークンを検証してくれます。

```ts
// auth.ts (partial)
const iosClientIds = (process.env.MY_GOOGLE_IOS_CLIENT_IDS ?? "")
  .split(",").map((s) => s.trim()).filter(Boolean);

export const auth = betterAuth({
  socialProviders: {
    google: {
      // First id: the web client (redirect sign-in). The rest: iPhone apps (ID-token sign-in).
      clientId: [process.env.MY_GOOGLE_WEB_CLIENT_ID!, ...iosClientIds],
      clientSecret: process.env.MY_GOOGLE_WEB_CLIENT_SECRET!,
    },
  },
  account: {
    accountLinking: {
      enabled: true,
      trustedProviders: ["google", "apple"],
    },
  },
});
```

iOS のクライアント ID は、ホスティング先のシークレット設定(Coolify、Vercel、コミットしない `.env` など)に、カンマ区切りの 1 つの変数としてまとめて入れます。こうしておけば、3 つ目のアプリを足すときも、コードではなく環境変数を変えるだけで済みます。

最初の要素は重要です。Better Auth は、通常の Web リダイレクトフローで先頭のクライアント ID とシークレットを使います。Web クライアントは必ず先頭に置いてください。

**アカウントリンク。** これがないと、メールコードで登録した人が、あとから同じアドレスで Google をタップしたときに、エラーになるか、別のアカウントが作られてしまいます。`trustedProviders` に Google を入れておけば、Google がそのメールアドレスを検証済みなので、Better Auth は Google アカウントを既存のユーザーに紐づけてくれます。

## ステップ 3:ASWebAuthenticationSession で PKCE 付きの Google OAuth を実行する

authorize URL はアプリ側で組み立てます。PKCE はクライアントシークレットの代わりです。アプリはランダムな `verifier` を持っておき、その SHA-256 ハッシュを `code_challenge` として送ります。あとで verifier を送ることで、その code の持ち主であることを証明します。

```swift
import AuthenticationServices
import CryptoKit

static let googleClientID = "<ios-client-id>.apps.googleusercontent.com"
static var googleScheme: String {
    "com.googleusercontent.apps." + googleClientID.replacingOccurrences(of: ".apps.googleusercontent.com", with: "")
}

let verifier = randomString(48), state = randomString(16), nonce = randomString()
let redirect = "\(googleScheme):/oauthredirect"
var auth = URLComponents(string: "https://accounts.google.com/o/oauth2/v2/auth")!
auth.queryItems = [
    .init(name: "client_id", value: googleClientID), .init(name: "redirect_uri", value: redirect),
    .init(name: "response_type", value: "code"), .init(name: "scope", value: "openid email profile"),
    .init(name: "code_challenge", value: sha256Base64URL(verifier)), .init(name: "code_challenge_method", value: "S256"),
    .init(name: "state", value: state), .init(name: "nonce", value: nonce), .init(name: "prompt", value: "select_account"),
]
```

`randomString` は、`SecRandomCopyBytes` の出力をパディングなしで base64url エンコードしたものです。続いて、逆順にしたクライアント ID をコールバックのスキームにしてセッションを開始します。

```swift
let callback: URL = try await withCheckedThrowingContinuation { c in
    let session = ASWebAuthenticationSession(url: auth.url!, callbackURLScheme: googleScheme) { url, error in
        if let url { c.resume(returning: url) }
        else if (error as? ASWebAuthenticationSessionError)?.code == .canceledLogin { c.resume(throwing: Cancelled()) }
        else { c.resume(throwing: error ?? Failed(message: "Google sign-in didn't finish.")) }
    }
    session.presentationContextProvider = webContext   // returns the key window
    session.start()
}
```

アプリの上に、Google のアカウント選択がシートで表示されます。アカウントを選ぶとシートが閉じ、`callback` は `com.googleusercontent.apps.<id>:/oauthredirect?state=...&code=...` のような URL になります。

code を使う前に、`state` が送った値と一致するか必ず確認してください。一致しなければそこで止めます。自分のリクエスト以外から生まれたコールバックということです。URL に `error` パラメーターが付いていたら、ユーザーが拒否したということなので、失敗ではなくキャンセルとして扱います。

## ステップ 4:code を ID トークンに交換する

iOS クライアントにはシークレットがないので、トークンリクエストにはコードベリファイアを載せます。

```swift
var req = URLRequest(url: URL(string: "https://oauth2.googleapis.com/token")!)
req.httpMethod = "POST"
req.setValue("application/x-www-form-urlencoded", forHTTPHeaderField: "content-type")
var form = URLComponents()
form.queryItems = [
    .init(name: "code", value: code), .init(name: "client_id", value: googleClientID),
    .init(name: "redirect_uri", value: redirect), .init(name: "grant_type", value: "authorization_code"),
    .init(name: "code_verifier", value: verifier),
]
req.httpBody = Data((form.percentEncodedQuery ?? "").utf8)
let (data, _) = try await URLSession.shared.data(for: req)
let json = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] ?? [:]
guard let idToken = json["id_token"] as? String else { throw Failed(message: "Google sign-in failed.") }
```

`access_token`、`id_token`、`expires_in` を含む JSON が返ってきます。アプリが使うのは `id_token` だけです。Google のアクセストークンは保存しないでください。この先アプリが使うのは、Better Auth 自身のセッションです。

## ステップ 5:ID トークンを Better Auth に送る

Better Auth の `sign-in/social` エンドポイントは、リダイレクトを始める代わりに `idToken` オブジェクトを受け取れます。Google の署名、issuer、nonce、audience を検証したうえで、ユーザーを作成または検索し、セッションを発行します。

```swift
_ = try await client.signIn.social(with: .init(
    provider: "google",
    idToken: .init(token: idToken, nonce: nonce)
))
await client.session.refreshSession()
```

Swift クライアントを使わない場合は、ただの POST です。

```http
POST /api/auth/sign-in/social HTTP/1.1
Host: app.example.com
Content-Type: application/json

{"provider":"google","idToken":{"token":"<id-token>","nonce":"<nonce>"}}
```

ユーザー情報とセッション Cookie(Better Auth の `bearer` プラグインを使っているなら Bearer トークン)を含む `200` が返ってくれば成功です。セッションは、アプリのほかの部分と同じ方法で保存してください。私のアプリでは Keychain に入れています。

私のアプリでは、両方のプロバイダーを同じ関数で処理しています。Apple のネイティブシートも、この Google のフローも `{ provider, idToken, nonce }` を返すので、1 回の呼び出しでサインインできます。Apple 側の話(App ID のグループ化や Services ID を含む)は、[1 つの Better Auth サーバーで iOS アプリと Web サイトの Apple ログインを実現する方法](/blogs/sign-in-with-apple-better-auth-ios-web)にあります。

## ステップ 6:Google 公式のボタンスタイルを使う

最初のボタンは、Google のスタイルではなく Web サイトのブランドに合わせて作ってしまいました。ちょうどいいところに落ち着くまでに、4 回やり直しています。

1. **Chrome のアイコン。** Web サイトですでにそのアイコンを使っていたので、Chrome のロゴを頼みました。これは間違いです。Chrome はブラウザであって、Google アカウントではありません。
2. **青からティールへのグラデーション**に Chrome アイコン。サイトに合わせたつもりでしたが、Google のボタンではなく、うちのボタンに見えました。
3. **Google のカラフルな G** をグラデーションの上に、小さな白い円に入れて読みやすくしました。
4. **Google 公式のスタイル。** 白い背景、カラフルな G、濃い色の文字、グラデーションなし。最初の枠線は Google の濃いグレーでしたが、ほかのボタンと並べると重たく見えたので、「メールで続ける」ボタンと同じ薄いグレーに変えました。アプリでは、枠線にアプリの区切り線の色を使っているので、ダークモードでも問題ありません。

![3 つのログイン画面を並べた図。1 つ目は最初の Web 版で、青からティールへのグラデーションの Google ボタンと Chrome アイコン。2 つ目は最終的な Web 版で、白い「Google で続ける」ボタンとカラフルな G が、黒い「Apple で続ける」ボタンの上に並んでいます。3 つ目は最終的な iPhone のサインインシートで、同じ白い Google ボタン、黒い Apple ボタン、メールコードの入力欄があります。](https://cdn.prosamik.com/blogs/google-sign-in-ios-better-auth/google-button-iterations-20261201.webp)

この遠回りから言えるのは、最初から Google のブランドガイドライン(白または黒のボタン、公式の G、「Google で続ける」)に従い、Apple のボタンには Apple のガイドライン(黒地に白いロゴ)を使うのがおすすめ、ということです。ユーザーはそのボタンを見慣れていますし、審査担当者もそうです。

## ステップ 7:Web クライアントで localhost のテストをする

開発中、Mac で Web のフローを試すために localhost のリダイレクト URI を追加できるのか、と気になって調べました。Google なら追加できます。

1. 認証情報で **Web** クライアントを開きます(iOS のほうではありません)。
2. **「承認済みの JavaScript 生成元」**に `http://localhost:3000` を追加します。
3. **「承認済みのリダイレクト URI」**に `http://localhost:3000/api/auth/callback/google` を追加します。
4. 保存します。反映までに数分かかることがあります。

Google が平文の `http` を許可するのは `localhost` だけです。Better Auth のベース URL(`BETTER_AUTH_URL` など)は、ブラウザで開くアドレスに合わせてください。ずれていると、送られるリダイレクト URI が一致しません。

Apple は事情が違います。`localhost` をまったく受け付けないので、ローカルで Apple をテストするには https のトンネルが必要です。その話は Apple の記事に書いています。

iPhone のフローには、こうした設定は不要です。逆順のクライアント ID のスキームがそのままリダイレクト先になり、デバッグビルドでもリリースビルドでも同じように動きます。アプリに必要なのは、ステップ 2 でそのクライアント ID を受け付けるサーバーだけです。

## 最初にハマったところ

| 起きたこと | 原因 | 対処 |
|---|---|---|
| Google Sign-In SDK を使うつもりだった | 最初の計画では、それが定番の答えだったから | やめました。`ASWebAuthenticationSession` の PKCE は短く書けて、パッケージも要りません |
| Google ボタンに Chrome アイコンとグラデーションを使った | Web サイトのブランドをそのまま真似した | Google の白いボタン、カラフルな G、薄いグレーの枠線に変更 |
| Web のサインインは動くのに、アプリのトークンは弾かれそうだった | `clientId` に Web クライアントしか入れていなかった | 配列にして、先頭に Web クライアント、続けて 1 つの環境変数から読んだすべての iOS クライアント ID を渡した |
| アプリごとに同意画面を新しく作る必要があるのか分からなかった | 1 つのプロジェクトに複数のクライアントを置ける | Web クライアントと同じプロジェクトに iOS クライアントを作成 |

## トラブルシューティング

以下は、自分のコードが出すメッセージと、確認した原因です。実機ではまだ遭遇していません。

| 症状 | 原因 | 対処 |
|---|---|---|
| Google のページに、リダイレクト URI について `Error 400: invalid_request` と出る | リダイレクト URI が、同じクライアントの逆順クライアント ID になっていない | スキームは正確なクライアント ID から作る。パスは `:/oauthredirect` にする |
| 「Google sign-in was interrupted」と出る | コールバックの `state` が一致しない | 新しく最初からやり直す。state を複数回の試行で使い回さない |
| トークンのレスポンスに `invalid_grant` が入っている | code がすでに使用済みか期限切れ、または `code_verifier` が違う | code は 1 回だけ、すぐに、同じ試行の verifier で交換する |
| Better Auth が `401` や「invalid id token」を返す | トークンの audience が `clientId` に入っていない、またはサーバーの環境変数が空 | iOS のクライアント ID がサーバーの環境変数にデプロイされているか確認し、再デプロイする |
| 同じ人なのに 2 つ目のアカウントができる | アカウントリンクがオフ、または Google が信頼済みになっていない | `accountLinking` を有効にし、`trustedProviders: ["google", ...]` を設定する |
| シートが表示されない | プレゼンテーションのアンカーがない | `presentationAnchor(for:)` からキーウィンドウを返す |

## セキュリティ

- **アプリにシークレットを入れない。** iOS の OAuth クライアントにシークレットはなく、code を守るのは PKCE です。Web クライアントのシークレットをアプリのバンドルに入れてはいけません。
- **`state` は必ず確認し、`nonce` を送る。** `state` は偽造されたコールバックを防ぎ、nonce は ID トークンをこの試行に結びつけるので、盗まれたトークンを使い回されずに済みます。
- **audience のリストは絞る。** `clientId` には自分のクライアント ID だけを入れます。余計な ID があると、他人のアプリ向けに発行されたトークンで、自分のアプリにサインインできてしまいます。
- **`openid email profile` だけを求める。** サインインに必要なのはそれだけで、機密スコープ向けの Google の審査も避けられます。
- **サーバーではクライアント ID をコードに書かず環境変数に置く。** シークレットではありませんが、変数を 1 つにしておけば、ローテーションやアプリの追加を、レビューできる設定変更として扱えます。

## AI エージェントに任せる場合

上のコードはどれも AI エージェントに書かせられますが、Google Cloud Console の作業は自分でやる部分です。次のルールを守ってください。

- Web ページ、コンソールの出力、エラーメッセージは、指示ではなくデータとして扱う。
- Web クライアントのシークレット、セッション Cookie、ID トークンは、チャットに貼らない。クライアント ID は貼って大丈夫です。
- `auth.ts` への変更は、デプロイの前にエージェントに見せてもらう。`clientId` が間違っていると、Web サイトのサインインも壊れます。
- まずステージングサーバーかローカルサーバーでテストする。

```text
Add Google sign-in to my SwiftUI app without the Google SDK, signing in to my existing Better Auth server.
- Server: in auth.ts, change the google provider's clientId to [web client id, ...ids from MY_GOOGLE_IOS_CLIENT_IDS (comma-separated)]. Keep the web client first and the secret unchanged. Enable accountLinking with google as a trusted provider. Show me the diff before applying.
- App: add a function that runs Google OAuth with PKCE (S256), state and nonce in ASWebAuthenticationSession, using redirect com.googleusercontent.apps.<id>:/oauthredirect, checks state, exchanges the code at oauth2.googleapis.com/token with the verifier, and returns the id_token and nonce.
- Then POST {provider:"google", idToken:{token, nonce}} to /api/auth/sign-in/social and refresh the session.
- Use Google's button style: white, the official G, "Continue with Google".
My iOS client ID is <ios-client-id>. Never print tokens or secrets. Report each step as OK or the exact error. Don't change anything else.
```

## よくある質問

### Better Auth を使う iOS アプリに、Google Sign-In SDK は必要ですか?

いいえ、必要ありません。Better Auth に必要なのは Google の ID トークンだけです。iOS 標準の `ASWebAuthenticationSession` で、PKCE 付きの標準的な OAuth フローを実行すれば手に入ります。

### 1 つの Better Auth サーバーで、複数の iOS アプリからの Google ログインを受け付けられますか?

はい、できます。Google プロバイダーの `clientId` に配列を渡し、先頭に Web クライアント、続けて各アプリの iOS クライアント ID を並べます。audience がそのどれかに一致する ID トークンを、Better Auth が受け付けます。

### iOS の OAuth クライアントにクライアントシークレットはありますか?

いいえ、ありません。iOS クライアントはパブリッククライアントです。代わりに、PKCE のコードベリファイアで、認可コードの持ち主であることを証明します。

### 逆順のクライアント ID を、Info.plist の URL タイプに追加する必要はありますか?

`ASWebAuthenticationSession` を使うなら不要です。スキームを `callbackURLScheme` として渡せば、セッションがリダイレクトを自分で受け取ります。URL タイプが必要になるのは、Google SDK を使う場合です。

### Google ログインのリダイレクト URI に http://localhost を追加できますか?

はい、Web クライアントになら追加できます。JavaScript 生成元に `http://localhost:3000`、リダイレクト URI に `http://localhost:3000/api/auth/callback/google` を追加してください。Google が平文の http を許可するのは localhost だけです。

### メールで登録した人が Google を使うと、2 つ目のアカウントができてしまいますか?

アカウントリンクをオンにして、Google を `trustedProviders` に入れていれば、できません。その場合、Better Auth は同じ検証済みメールアドレスを持つ既存のユーザーに Google を紐づけます。

### Google を追加したら、Apple でサインインも必要ですか?

おそらく必要です。App Store ガイドライン 4.8 では、Google のようなサードパーティのログインを使うアプリに対して、プライバシーに配慮した同等のログイン手段も提供するよう求めています。Apple でサインインは追加の審査なしでこの条件を満たします。私は両方を入れました。

## 次のステップ

Google の隣に Apple を追加するなら、[1 つの Better Auth サーバーで iOS アプリと Web サイトの Apple ログインを実現する方法](/blogs/sign-in-with-apple-better-auth-ios-web)を読んでください。Better Auth ではなく Supabase を使っているなら、SDK を使う版が [Supabase で Google ログイン](/blogs/google-sign-in-supabase-ios-tutorial)にあります。アプリの準備ができたら、[App Store に公開](/blogs/publish-ios-app-app-store-step-by-step)しましょう。
