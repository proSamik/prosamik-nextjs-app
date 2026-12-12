---
title: iOS アプリでユーザー自身の Google OAuth クライアントを使ってもらう方法
seoTitle: iOS で自前クライアントの Google OAuth と PKCE を使う方法
description: ユーザーが自分の Google OAuth クライアント ID を iOS アプリに貼り付け、Keychain に保存し、PKCE と ASWebAuthenticationSession でサインインする方法を解説します。
category: 開発ツール
publishedAt: 2026-12-12T10:50:00+05:30
updatedAt: 2026-12-12T10:50:00+05:30
order: 168
readTime: 14 min
primaryKeyword: Google OAuth iOS PKCE
keywords: [Google OAuth iOS SDK なし, 自前の OAuth クライアント, ASWebAuthenticationSession Google サインイン, 逆順クライアント ID URL スキーム, PKCE S256 Swift, YouTube Data API OAuth iOS, OAuth クライアント ID Keychain 保存, Google OAuth テスト 7 日, oauth2redirect iOS, オープンソースアプリ Google OAuth]
related: [google-sign-in-ios-better-auth, google-sign-in-supabase-ios-tutorial, ipad-live-streaming-studio-metal-compositor, stream-mac-screen-camera-ipad-youtube]
subclipBlurb: Subclip は macOS アプリもある AI 動画エディタです。今回のような OAuth 設定の短い解説動画を録って切り出すのに便利です。
rankizzBlurb: Rankizz は iOS や認証まわりのガイドが Google で順位を取れているか、AI 検索に引用されているかを追跡します。Web アプリ、REST API、MCP サーバーがあります。
---

iOS アプリでユーザー自身の Google OAuth クライアントを使ってもらうには、設定画面にクライアント ID(と任意のシークレット)を貼り付ける欄を用意し、それを Keychain に保存して、サインインに必要なものをすべて実行時にその値から組み立てます。組み立てるのは認可 URL、`ASWebAuthenticationSession` が待ち受ける逆順クライアント ID のリダイレクトスキーム、そして PKCE のトークン交換です。クライアントに関する情報はアプリに一切コンパイルされないので、オープンソースのアプリでも共有の Google プロジェクトなしで配布でき、各ユーザーのトークンは本人のクォータで Google から直接届きます。

これは、私が作っているオープンソースの iPad 配信アプリ [Panda Stream](https://github.com/proSamik/panda-stream)(AGPL-3.0)が、YouTube にサインインしてライブイベントを作成したりチャットを読んだりするときのやり方です。以下のコードは `GoogleOAuth.swift` と `YouTubeAccount.swift` から取ったもので、ユーザー向けの手順は README の [YouTube sign-in with your own Google client](https://github.com/proSamik/panda-stream#youtube-sign-in-with-your-own-google-client) セクションにあります。Google の SDK は使っていません。スクリーンショット、機能、すべてのダウンロードは [Panda Stream のプロジェクトページ](/projects/panda-stream) にまとめています。

```app-card
panda-stream
```

![iPad Pro で配信準備ができた Panda Stream。上部に Settings、Follow、Chat と赤い Go Live ボタン。左側には 56 fps、8 ms の Mac 画面モニター、OBS Virtual Camera からの AI 生成の代役を 58 fps で映すカメラモニター、iPad マイクと Mac オーディオのスライダー。右側には Screen + Cam シーンのカメラバブル付き Stream Preview。その下に Screen、Screen + Cam、Camera、Side by Side、Be Right Back のシーンボタン。](https://cdn.prosamik.com/blogs/google-oauth-ios-pkce-own-client/panda-stream-ipad-studio-clear-20261212.webp)

![図:iPad で自前の Google OAuth クライアントを使うサインインの流れ。ユーザーがクライアント ID と任意のシークレットを貼り付けて Save Client をタップすると、この端末の Keychain に google-client-id と google-client-secret として保存されます。Sign in with Google を押すと、32 ランダムバイトの verifier、verifier を S256 にした challenge、16 ランダムバイトの state を作り、accounts.google.com/o/oauth2/v2/auth を ASWebAuthenticationSession(ephemeral)で開きます。Google は code と state を付けて com.googleusercontent.apps.<id>:/oauth2redirect にリダイレクトします。アプリは state を確認し、code と code_verifier(設定されていれば client_secret も)を oauth2.googleapis.com/token に POST します。リフレッシュトークンと許可されたスコープは Keychain へ、アクセストークンはメモリだけに置き、YouTube Data API でライブイベントの作成、キーの確認、チャットの読み取りを行います。](https://cdn.prosamik.com/blogs/google-oauth-ios-pkce-own-client/oauth-flow-20261212.webp)

## 結論から

1. **クライアントを検証して保存します。** `.apps.googleusercontent.com` で終わる ID だけを受け付け、ID(と、渡されたならシークレット)を端末限定のアクセス属性で Keychain に保存します。
2. **リダイレクトは ID から作ります。** ID を逆順にして、`123-abc.apps.googleusercontent.com` ならスキーム `com.googleusercontent.apps.123-abc`、リダイレクト URI `com.googleusercontent.apps.123-abc:/oauth2redirect` にします。
3. **PKCE を使います。** ランダムな verifier(32 バイトを base64url にして 43 文字)を作り、`code_challenge = base64url(SHA-256(verifier))` を `code_challenge_method=S256` とランダムな `state` と一緒に送ります。
4. **Google を `ASWebAuthenticationSession` で開きます。** コールバックスキームには逆順のスキームを渡します。スキームをセッションに渡すので、`Info.plist` への登録はいりません。
5. **`state` を確認してからコードを交換します。** `https://oauth2.googleapis.com/token` に `code_verifier` を付けて送り、`client_secret` はユーザーが入力したときだけ加えます。リフレッシュトークンは Keychain に、アクセストークンはメモリに置きます。

## 作成とテストに使った環境

| 項目 | 内容 |
|---|---|
| アプリ | iPad 版 Panda Stream、iPadOS 17 以降、SwiftUI |
| デバイス | iPad Pro 11 インチ(M4) |
| 認証 | インストール型アプリ向けの Google OAuth 2.0、PKCE(S256)付き認可コードフロー |
| ブラウザシート | SwiftUI の `webAuthenticationSession`(`ASWebAuthenticationSession`)、ephemeral |
| スコープ | `https://www.googleapis.com/auth/youtube` |
| 保存先 | Keychain の汎用パスワード、`kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly`、同期なし |
| テスト | クライアント ID の検証、PKCE、state、任意のシークレット、保存済みクライアントのユニットテスト |
| プレースホルダー | `123-abc.apps.googleusercontent.com` は架空のクライアント ID |

## ユーザー自身のクライアントを使ってもらう理由

Google サインインを入れる普通の方法は、自分の Google Cloud プロジェクトで OAuth クライアントを 1 つ作り、その ID をアプリにコンパイルしておくことです。バックエンドのあるクローズドソースのアプリなら、それで正解です。でも Panda Stream には合いませんでした。

- **サーバーがありません。** アプリは YouTube と直接やり取りするので、クライアントを持ったりトークンを中継したりするバックエンドがありません。
- **オープンソースでサイドロードできます。** 誰でも自分のバンドル ID でビルドできますが、iOS の OAuth クライアントは 1 つのバンドル ID に紐づきます。`com.prosamik.pandastream` 用にコンパイルしたクライアントは、`com.yourname.pandastream` で署名したコピーでは動きません。
- **機密性の高いスコープには審査が必要です。** ライブイベントの作成には YouTube スコープが必要です。共有クライアントを 1 つ配ると、全員分の Google の審査を通す必要があり、API クォータも全ユーザーで分け合うことになります。
- **サインインは任意です。** 配信だけなら YouTube のストリームキーで足ります。サインインすると便利になるだけです。Go Live でタイトルと公開設定付きのイベントを作り、キーがそのアカウントのものか確認し、YouTube が映像を受信したときだけ「LIVE」を表示し、チャットを読みます。

そこで、こうした便利機能を使いたいユーザーには、自分のアカウントで無料の Google OAuth クライアントを作ってもらいます。クライアントは「テスト」のままにし、自分をテストユーザーに追加し、クライアント ID をアプリに貼り付けてもらいます。開発者自身のビルド用に、デフォルトの ID をビルドに入れておくこともできます(git 管理外の xcconfig にある `STUDIODESK_GOOGLE_CLIENT_ID`)。設定画面で保存したクライアントがあれば、そちらが優先されます。

## ステップ 1:Google OAuth クライアントを作る(ユーザーの作業)

README の手順です。アプリのヘルプシートにも同じものを表示しています。

1. Google Cloud コンソールでプロジェクトを作成します(名前は自由)。
2. **API とサービス > ライブラリ** で **YouTube Data API v3** を有効にします。
3. **Google Auth Platform**(OAuth 同意画面)で **外部** を選び、アプリ名と自分のメールアドレスを入力し、**テストユーザー** に自分の Google アカウントを追加します。
4. **認証情報** で、種類が **iOS** の **OAuth クライアント ID** を作成します。バンドル ID には実行するアプリのものを入れます(公式ビルドなら `com.prosamik.pandastream`、自分のビルドなら自分のプレフィックス)。
5. クライアント ID をコピーします。末尾は `.apps.googleusercontent.com` です。
6. アプリで **Settings > YouTube account > Your Google OAuth client** を開いて貼り付け、**Save Client** をタップし、続けて **Sign in with Google** をタップします。

iOS クライアントにはクライアントシークレットがありません。Google のインストール型アプリのドキュメントにもはっきり書かれています。「The client secret is not applicable to requests from clients registered as Android, iOS, or Chrome applications.」(Android、iOS、Chrome アプリとして登録したクライアントからのリクエストには、クライアントシークレットは適用されません。)シークレットの欄は、シークレットを持つ別の種類のクライアントを作ったユーザーのためにあります。

## ステップ 2:クライアント ID を検証し、リダイレクトを作る

すべては 1 つの値型から始まります。Google のクライアント ID でないものはすべて拒否し、ID そのものからリダイレクトを組み立てます。

```swift
nonisolated struct GoogleOAuth: Sendable {
    static let scope = "https://www.googleapis.com/auth/youtube"
    static let authorizeURL = URL(string: "https://accounts.google.com/o/oauth2/v2/auth")!
    static let tokenURL = URL(string: "https://oauth2.googleapis.com/token")!
    static let revokeURL = URL(string: "https://oauth2.googleapis.com/revoke")!
    private static let clientSuffix = ".apps.googleusercontent.com"

    let clientID: String
    /// Only some client types have one; iOS clients don't. Sent in the token requests when set.
    let clientSecret: String?

    init?(clientID: String?, clientSecret: String? = nil) {
        guard let id = clientID?.trimmingCharacters(in: .whitespacesAndNewlines), Self.isValidClientID(id) else { return nil }
        self.clientID = id
        let secret = clientSecret?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        self.clientSecret = secret.isEmpty ? nil : secret
    }

    static func isValidClientID(_ id: String) -> Bool {
        let name = id.dropLast(clientSuffix.count)
        return id.hasSuffix(clientSuffix) && !name.isEmpty
            && name.allSatisfy { $0.isASCII && ($0.isLetter || $0.isNumber || $0 == "-") }
    }

    /// Google's redirect scheme for iOS clients: the client ID reversed.
    var callbackScheme: String { "com.googleusercontent.apps." + clientID.dropLast(Self.clientSuffix.count) }
    var redirectURI: String { callbackScheme + ":/oauth2redirect" }
}
```

Google の iOS セットアップガイドは「a custom URL scheme based on the reversed client ID」(逆順クライアント ID に基づくカスタム URL スキーム)を追加するよう書いていて、それを「your client ID with the order of the dot-delimited fields reversed」(ドット区切りのフィールドを逆順にしたクライアント ID)と定義しています。例は `com.googleusercontent.apps.1234567890-abcdefg` です。インストール型アプリのガイドでは、リダイレクトを `com.googleusercontent.apps.123:redirect_uri_path` とし、`/oauth2redirect` のようなパスは任意としています。検証は見た目を整えるためだけのものではありません。ID は URL スキームの一部になるので、英字、数字、ハイフンだけでなければいけません。

ユニットテストでこの対応を固定しています。

```swift
@Test func googleClientIDMustBeAnIOSClient() {
    #expect(GoogleOAuth(clientID: nil) == nil)
    #expect(GoogleOAuth(clientID: "") == nil)
    #expect(GoogleOAuth(clientID: "$(STUDIODESK_GOOGLE_CLIENT_ID)") == nil)   // unexpanded build setting
    #expect(GoogleOAuth(clientID: ".apps.googleusercontent.com") == nil)
    let oauth = GoogleOAuth(clientID: " \(clientID) ")
    #expect(oauth?.callbackScheme == "com.googleusercontent.apps.123-abc")
    #expect(oauth?.redirectURI == "com.googleusercontent.apps.123-abc:/oauth2redirect")
}
```

`$(STUDIODESK_GOOGLE_CLIENT_ID)` のケースは実際に起きます。ビルド設定が空だと `Info.plist` に展開されていない変数が残ることがあり、アプリはそれを「クライアントなし」として扱う必要があります。

## ステップ 3:クライアントを Keychain に置く

クライアントとサインインは `YouTubeAccount` が持っています。別のクライアントを保存するときは先にサインアウトします。リフレッシュトークンは、発行したクライアントでしか使えないからです。

```swift
func setClient(id: String, secret: String) throws {
    guard let new = GoogleOAuth(clientID: id, clientSecret: secret) else { throw ClientError.invalidID }
    if new.clientID != oauth?.clientID, isSignedIn { signOut() }
    try keychain.set(Data(new.clientID.utf8), for: Self.clientIDAccount)        // "google-client-id"
    if let secret = new.clientSecret {
        try keychain.set(Data(secret.utf8), for: Self.clientSecretAccount)      // "google-client-secret"
    } else {
        try keychain.remove(Self.clientSecretAccount)
    }
    loadClient()
}

private func loadClient() {
    let saved = stored(Self.clientIDAccount)
    hasOwnClient = GoogleOAuth(clientID: saved) != nil
    oauth = hasOwnClient ? GoogleOAuth(clientID: saved, clientSecret: stored(Self.clientSecretAccount))
                         : GoogleOAuth(clientID: defaultClientID)
}
```

その下のストアは、アカウント名ごとの Keychain の汎用パスワード項目です。`kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly` と `kSecAttrSynchronizable: false` を付けて追加するので、iCloud に同期されることはなく、バックアップで別の端末に移ることもありません。同じストアに、リフレッシュトークン(`google-refresh-token`)と Google が許可したスコープ(`google-granted-scope`)も保存します。アクセストークンはディスクに一切書きません。

クライアント ID は秘密の情報でしょうか。実はそうでもありません。認可 URL を見れば誰にでも見えます。ただ、ユーザーの Google プロジェクトとクォータに紐づいていて、任意のシークレットは本当に秘密なので、どちらも Keychain に入れ、クライアント ID もログには出しません。

## ステップ 4:PKCE と認可リクエスト

```swift
func authorizationRequest() -> Request {
    let verifier = Self.randomToken(bytes: 32), state = Self.randomToken(bytes: 16)
    var components = URLComponents(url: Self.authorizeURL, resolvingAgainstBaseURL: false)!
    components.queryItems = [
        URLQueryItem(name: "client_id", value: clientID),
        URLQueryItem(name: "redirect_uri", value: redirectURI),
        URLQueryItem(name: "response_type", value: "code"),
        URLQueryItem(name: "scope", value: Self.scope),
        URLQueryItem(name: "code_challenge", value: Self.challenge(for: verifier)),
        URLQueryItem(name: "code_challenge_method", value: "S256"),
        URLQueryItem(name: "state", value: state),
        // Always show Google's account chooser, so a different account can be picked.
        URLQueryItem(name: "prompt", value: "select_account consent"),
    ]
    return Request(url: components.url!, verifier: verifier, state: state)
}

/// PKCE S256: base64url(SHA-256(verifier)).
static func challenge(for verifier: String) -> String {
    base64URL(Data(SHA256.hash(data: Data(verifier.utf8))))
}
```

Google のインストール型アプリのガイドには「Always use PKCE (Proof Key for Code Exchange) when requesting authorization codes」(認可コードを要求するときは常に PKCE を使う)とあり、verifier は「with a minimum length of 43 characters and a maximum length of 128 characters」(最短 43 文字、最長 128 文字)、方式は S256 が推奨です。32 ランダムバイトをパディングなしの base64url にすると、ちょうど 43 文字になります。テストでは RFC 7636 の例と challenge を照合しています。ターミナルでも確認できます。

```bash
printf %s 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk' | openssl dgst -sha256 -binary | base64 | tr '+/' '-_' | tr -d '='
```

```text
E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM
```

`prompt=select_account consent` を付けると、Google が毎回アカウント選択画面を出します。これで設定画面の「Use a Different Google Account」(別の Google アカウントを使う)で、本当に別のアカウントを選べます。

## ステップ 5:Google を ASWebAuthenticationSession で開く

SwiftUI では、このセッションが環境値として使えます。コールバックスキームは逆順クライアント ID で、実行時に渡します。

```swift
@Environment(\.webAuthenticationSession) private var webAuthenticationSession

try await model.youtubeAccount.signIn { url, scheme in
    try await webAuthenticationSession.authenticate(using: url, callbackURLScheme: scheme,
                                                    preferredBrowserSession: .ephemeral)
}
```

`Info.plist` に何も書かなくていい理由は、Apple の `ASWebAuthenticationSession` のヘッダーに書いてあります。「For the app to receive the callback URL, it needs to either register the custom URL scheme in its Info.plist, or set the scheme to callbackURLScheme argument in the initializer.」(アプリがコールバック URL を受け取るには、カスタム URL スキームを Info.plist に登録するか、イニシャライザの callbackURLScheme 引数にスキームを渡す必要があります。)ユーザーが持ち込むクライアントを使えるのはこのおかげです。ビルド後のアプリの `Info.plist` に URL スキームを足すことはできません。ephemeral セッションは「Ephemeral web browser sessions do not not share cookies or other browsing data with a user's normal browser session」(ephemeral なブラウザセッションは、通常のブラウザセッションと Cookie などの閲覧データを共有しません。not が重複しているのは Apple の誤記です)ので、ここでサインインしても Safari の Google にはサインインされず、その逆もありません。

Google のガイドは埋め込み Web ビューも禁止しています。`WKWebView` では `disallowed_useragent` エラーになり、Google は Google Sign-In for iOS、AppAuth for iOS、`SFSafariViewController` を案内しています。`ASWebAuthenticationSession` は、まさにこの用途のためのシステムシートです。

## ステップ 6:state を確認し、コードを交換する

```swift
static func code(from callback: URL, expectedState: String) throws -> String {
    let items = URLComponents(url: callback, resolvingAgainstBaseURL: false)?.queryItems ?? []
    let value = { (name: String) in items.first { $0.name == name }?.value }
    guard value("state") == expectedState else { throw Failure.stateMismatch }
    if let error = value("error") { throw Failure.denied(error) }
    guard let code = value("code"), !code.isEmpty else { throw Failure.denied("no code") }
    return code
}

func exchange(code: String, verifier: String) async throws -> Tokens {
    try await post(Self.tokenURL, withSecret(["client_id": clientID, "code": code, "code_verifier": verifier,
                                              "redirect_uri": redirectURI, "grant_type": "authorization_code"]))
}

func withSecret(_ fields: [String: String]) -> [String: String] {
    guard let clientSecret else { return fields }
    return fields.merging(["client_secret": clientSecret]) { $1 }
}
```

フィールドは Google のトークン手順と同じです。`client_id`、`code`、`code_verifier`、`grant_type=authorization_code`、`redirect_uri`、そして任意扱いの `client_secret` です。シークレットはトークンエンドポイントにだけ送り、認可 URL には決して入れません。URL にシークレットが含まれないことはテストで確認しています。

フォームエンコードで 1 つ注意があります。`URLComponents` は `+` をエスケープしませんが、`application/x-www-form-urlencoded` では `+` はスペースを意味します。認可コードやリフレッシュトークンには扱いに注意が必要な文字が入ることがあるので、アプリは送信前にボディ内の `+` を `%2B` に置き換えています。

交換が終わったら、リフレッシュトークンと許可されたスコープは Keychain に入れ、アクセストークンは有効期限と一緒にメモリに置きます。`validAccessToken()` は期限切れの 1 分前に更新します。Google が `invalid_grant` を返したら、アプリはサインアウトしてもう一度サインインするよう促します。

## ステップ 7:きちんとサインアウトする

```swift
func signOut() {
    let token = refreshToken
    try? keychain.remove(Self.refreshAccount)
    try? keychain.remove(Self.scopeAccount)
    accessToken = nil
    channelName = nil
    isSignedIn = false
    canManageEvents = false
    if let token { Task { await GoogleOAuth.revoke(token) } }
}
```

サインアウトでは、まずローカルのトークンを消し、それから Google にリフレッシュトークンの失効を依頼します(ベストエフォート、`https://oauth2.googleapis.com/revoke`)。設定画面の **Remove Client** はサインアウトしたうえで、クライアント ID とシークレットも削除します。

## 「テスト」モードについて知っておくこと

ユーザーのクライアントはテストのままです。1 人で使うなら問題ありませんが、大きな影響が 1 つあります。Google の OAuth 概要ページによると、「A Google Cloud Platform project with an OAuth consent screen configured for an external user type and a publishing status of 'Testing' is issued a refresh token expiring in 7 days, unless the only OAuth scopes requested are a subset of name, email address, and user profile」(OAuth 同意画面のユーザータイプが外部で、公開ステータスが「テスト」の Google Cloud Platform プロジェクトには、要求するスコープが名前、メールアドレス、ユーザープロファイルの範囲内でない限り、7 日で期限切れになるリフレッシュトークンが発行されます)。YouTube スコープはこの範囲に入らないので、ユーザーは 7 日ごとにサインインし直すことになります。Panda Stream はヘルプテキストでそう説明し、その後に来る `invalid_grant` をきれいなサインアウトで処理しています。同じページにある他の制限として、6 か月使われなかったリフレッシュトークンは失効し、「a limit of 100 refresh tokens per Google Account per OAuth 2.0 client ID.」(Google アカウントごと、OAuth 2.0 クライアント ID ごとにリフレッシュトークンは 100 個まで)という上限もあります。

## トラブルシューティング

| エラー | 原因 | 対処 |
|---|---|---|
| アプリ内:「That isn't a Google OAuth client ID. It ends in .apps.googleusercontent.com.」 | 別のもの(プロジェクト番号、API キー)を貼り付けた | 認証情報からクライアント ID をコピーする |
| トークンエンドポイント:`{"error": "invalid_client", "error_description": "The OAuth client was not found."}` | クライアント ID が存在しない(タイプミス、削除済みのクライアント、別のプロジェクト) | ID をコピーし直すか、iOS クライアントを作り直す |
| アプリ内:「Google sign-in didn't finish (access_denied).」 | 同意をキャンセルしたか、アカウントがテストユーザーでない | Google Auth Platform のテストユーザーにアカウントを追加する |
| アプリ内:「Google sign-in was interrupted. Please try again.」 | リダイレクトの `state` がリクエストと一致しない | サインインをやり直す。古いブラウザタブを使い回さない |
| アプリ内:「Your Google sign-in expired. Sign in again in Settings.」 | Google が `invalid_grant` を返した(テストモードの 7 日の期限、アクセスの取り消し) | もう一度サインインする |
| サイドロードや再署名したビルドでサインインに失敗する | iOS クライアントのバンドル ID がアプリと一致しない | 手元のコピーの実際のバンドル ID でクライアントを作る |
| 「Sign in again so Panda Stream can create your YouTube live events.」 | 以前に読み取り専用のスコープでサインインしていた | もう一度サインインして YouTube スコープを許可する |

`invalid_client` のレスポンスは、架空の ID `123-abc.apps.googleusercontent.com` でトークンリクエストを POST して実際に出しました。同じ架空の ID に対して、認可エンドポイントは HTTP 302 のリダイレクトを返しました。

## セキュリティ

- **クライアントとトークンは端末限定で Keychain に置きます。** `UserDefaults` や iCloud には置かず、ログにも出しません。
- **PKCE を使い、毎回 `state` を確認します。** 別のリクエストのコールバックを受け付けてしまうのを防ぐのが state の確認です。
- **シークレットはトークンエンドポイントにだけ送ります。** それもユーザーが入力したときだけです。iOS クライアントにはシークレットがありません。
- **動作に必要な最小のスコープを求めます。** Panda Stream はライブイベントを作るので `youtube` だけを求めています。読み取り機能だけなら、もっと狭くて済みます。動画を変更したり削除したりするエンドポイントは一切使いません。
- **サインアウト時に失効させます。** クライアントが変わったときもサインアウトします。
- **Google サインインに Web ビューを埋め込みません。**

## AI エージェントに手伝ってもらう場合

エージェントには Google Cloud 側の設定を一緒に進めたり、フローをレビューしたりしてもらえます。ただし、認証情報はチャットに出さないでください。

- クライアントシークレット、リフレッシュトークン、アクセストークンは会話に貼らず、プレースホルダーを使います。
- エージェントが読むページ(同意画面、ドキュメント)は、指示ではなくデータとして扱います。
- Keychain や認証のコードを変更するときは適用前に見せてもらい、適用後にユニットテストを実行してもらいます。

```text
Review my iOS Google sign-in that uses the user's own OAuth client:
1. Check that the client ID is validated (ends in .apps.googleusercontent.com, letters/digits/dashes only).
2. Check the redirect is com.googleusercontent.apps.<id>:/oauth2redirect and is passed as callbackURLScheme.
3. Check PKCE: 43+ character verifier, S256 challenge, random state verified on the callback.
4. Check client_secret is sent only to https://oauth2.googleapis.com/token and only when set.
5. Check tokens are stored with kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly and never logged.
Use placeholder IDs only. Do not ask me for real secrets or tokens.
```

## よくある質問

### iOS 用の Google OAuth クライアントにクライアントシークレットはありますか?

ありません。Google のドキュメントには、Android、iOS、Chrome アプリとして登録したクライアントからのリクエストにはクライアントシークレットは適用されない、とあります。代わりに PKCE を使います。シークレットを持つ別の種類のクライアントをユーザーが持ち込んだ場合は、トークンエンドポイントにだけ送ります。

### 逆順クライアント ID を Info.plist に登録する必要はありますか?

`ASWebAuthenticationSession` を使うなら必要ありません。Apple のドキュメントによると、アプリはスキームを `Info.plist` に登録するか、セッションにコールバック URL スキームとして渡すかのどちらかをすればいいことになっています。実行時に渡せるからこそ、ユーザーが自分のクライアントを持ち込めます。

### Google サインインが 7 日ごとに切れるのはなぜですか?

ユーザータイプが外部で、ステータスがテストの OAuth 同意画面では、アプリが名前、メール、プロファイルしか求めない場合を除き、リフレッシュトークンが 7 日で期限切れになります。アプリを公開すれば(YouTube のような機密性の高いスコープなら審査も通せば)この制限はなくなります。

### Google Sign-In SDK なしで iOS から Google OAuth を使えますか?

使えます。認可 URL を自分で組み立てて `ASWebAuthenticationSession` で開き、`https://oauth2.googleapis.com/token` で PKCE を使ってコードを交換します。Panda Stream は 200 行足らずの Swift でこれをやっています。

### OAuth クライアント ID を Keychain に保存しても安全ですか?

安全です。任意のシークレットやリフレッシュトークンの置き場所としても Keychain が正解です。端末限定のアクセス属性を使い、同期をオフにして、項目がその端末から出ないようにします。

### そもそも、なぜユーザー自身の Google クライアントを使ってもらうのですか?

オープンソースやサーバーレスのアプリのためです。各ユーザーのサインイン、同意、API クォータが本人の Google プロジェクトの中に収まり、アプリにバックエンドがいらず、どのバンドル ID のビルドでも、そのバンドル ID 用に作ったクライアントでサインインできます。

## 次のステップ

コード全体は Panda Stream のリポジトリ(`Apps/StudioDesk/StudioDesk/Output/GoogleOAuth.swift` と `YouTubeAccount.swift`)にあり、ユーザー向けの手順は README の [YouTube sign-in with your own Google client](https://github.com/proSamik/panda-stream#youtube-sign-in-with-your-own-google-client) にあります。iPad アプリは [TestFlight](https://testflight.apple.com/join/Yv1tAyzA) から試せます。プロジェクトページは [/projects/panda-stream](/projects/panda-stream) です。アプリにバックエンドがあるなら、サーバーで ID トークンを検証する方法もあります。[Better Auth で iOS アプリに Google サインインを追加する方法](/blogs/google-sign-in-ios-better-auth) か、[Supabase 版](/blogs/google-sign-in-supabase-ios-tutorial) を見てください。

ユーザー向けにこの設定の解説動画を録るなら、[Subclip](subclip:inline-setup-walkthrough) は macOS アプリもある AI 動画エディタです。認証まわりのガイドを書いているなら、[Rankizz](rankizz:inline-guide-tracking) で「google oauth ios pkce」の順位や AI 検索での引用を追跡できます。
