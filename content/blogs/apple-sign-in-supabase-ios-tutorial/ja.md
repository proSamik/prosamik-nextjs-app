---
title: Supabase で Apple でサインイン:iOS(SwiftUI)実装チュートリアル
seoTitle: Supabase × Apple でサインイン|iOS SwiftUI 実装ガイド
description: SwiftUI アプリに Apple でサインインを追加し、Supabase の signInWithIdToken でユーザーを検証する方法を解説します。nonce、Capability、Apple Developer の設定までまとめました。
category: Apple App Store
publishedAt: 2026-11-21T03:12:04+05:30
updatedAt: 2026-11-21T03:12:04+05:30
order: 75
readTime: 9 min
primaryKeyword: Apple でサインイン Supabase iOS
keywords: [Supabase Apple ログイン, Apple でサインイン SwiftUI, Supabase Auth iOS, signInWithIdToken, iOS 認証 実装, Apple ログイン nonce]
related: [publish-ios-app-app-store-step-by-step, google-sign-in-supabase-ios-tutorial, launch-mobile-app-with-payments-revenuecat]
subclipBlurb: Subclip なら画面デモを録画して編集できるので、サインインの流れを App Store のプレビューやチュートリアル動画で見せたいときにぴったりです。
rankizzBlurb: Rankizz は、サインイン機能を公開してプロモーションを始めたあとに、アプリのランディングページの検索順位と AI 検索での引用状況を追跡できます。
---

Apple でサインインを使うと、パスワードなしでワンタップでアカウントを作れます。他のソーシャルログインを用意しているアプリには、Apple でサインインの提供も求められます。Supabase ならウェブのリダイレクトは不要です。ネイティブの Apple シートが ID トークンを返すので、それを Supabase に渡せば、検証とセッション作成までやってくれます。このチュートリアルでは、SwiftUI アプリで全体の流れを順に見ていきます。メニュー名は Xcode のバージョンで変わるので、手順の順番を追いつつ、正確なラベルは Supabase と Apple の最新ドキュメントで確認してください。

::youtube[E1j70_Up6aU] Supabase で Apple でサインイン:iOS チュートリアル

![図:アプリは生のnonceを作って保持し、AppleのシートにはそのSHA-256ハッシュを渡します。Appleはidentity tokenを返し、名前は初回のサインインのときだけ届きます。アプリはトークンと生のnonceでsignInWithIdTokenを呼び、SupabaseのAppleプロバイダーがバンドルIDとnonceのハッシュ一致を確認してセッションを作ります。credential.fullNameはすぐに保存します。](https://cdn.prosamik.com/blogs/apple-sign-in-supabase-ios-tutorial/apple-sign-in-supabase-nonce-flow-diagram-20261214.webp)

## 結論から

1. App ID と Xcode の両方で **Sign in with Apple** Capability を有効にします。
2. Supabase で Apple プロバイダーをオンにし、アプリの bundle ID を許可するクライアント ID に追加します。
3. アプリでは、ハッシュ化した nonce を付けて Apple の認証情報をリクエストします。
4. 返ってきた ID トークンと元の nonce を、Supabase Swift SDK の `signInWithIdToken` に渡します。
5. 実機でテストします。このフローはシミュレータだと不安定です。

## ステップ 1:Apple Developer と Xcode

Apple Developer アカウントにサインインし、**Identifiers** を開いて、アプリの App ID を選び **Sign in with Apple** を有効にします。Xcode ではターゲットを開き、**Signing and Capabilities** で **+ Capability** をクリックして **Sign in with Apple** を追加します。bundle ID は App ID と完全に一致している必要があります。

## ステップ 2:Supabase のプロバイダー設定

Supabase のダッシュボードで **Authentication**、**Providers** の順に開き、**Apple** を有効にします。ネイティブアプリで重要なのはクライアント ID のリストです。たとえば `com.example.myapp` のように、自分の bundle ID を追加してください。ウェブのリダイレクト方式では Services ID と署名キーが必要ですが、ネイティブのトークン方式では不要です。

## ステップ 3:nonce 付きで認証情報をリクエストする

nonce は、盗まれたトークンの使い回し(リプレイ)を防ぎます。ランダムな文字列を作り、その SHA-256 ハッシュを Apple に送り、元の値は Supabase 用に手元に残します。

```swift
import AuthenticationServices
import CryptoKit
import Supabase

func randomNonce(length: Int = 32) -> String {
    let chars = Array("0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-._")
    return String((0..<length).compactMap { _ in chars.randomElement() })
}

func sha256(_ input: String) -> String {
    SHA256.hash(data: Data(input.utf8)).map { String(format: "%02x", $0) }.joined()
}

struct AppleSignInButton: View {
    @State private var nonce = ""
    let client: SupabaseClient

    var body: some View {
        SignInWithAppleButton(.signIn) { request in
            nonce = randomNonce()
            request.requestedScopes = [.fullName, .email]
            request.nonce = sha256(nonce)
        } onCompletion: { result in
            guard case .success(let auth) = result,
                  let credential = auth.credential as? ASAuthorizationAppleIDCredential,
                  let tokenData = credential.identityToken,
                  let idToken = String(data: tokenData, encoding: .utf8) else { return }
            Task {
                try await client.auth.signInWithIdToken(
                    credentials: .init(provider: .apple, idToken: idToken, nonce: nonce)
                )
            }
        }
    }
}
```

## ステップ 4:初回サインイン時に名前を保存する

Apple がユーザーの名前とメールアドレスを返すのは、そのユーザーが初めてアプリを承認したときだけです。名前が必要なら、その場で `credential.fullName` を読み取って、プロフィールのテーブルに保存してください。2 回目以降のサインインでは空になります。

## ステップ 5:テスト

Apple ID にサインインした実機で動かします。**Authentication、Users** を開いて、Apple プロバイダーの新しいユーザーが追加されていることを確認しましょう。いったんサインアウトして、もう一度サインインし、同じユーザーが戻ってくることも確かめます。

## トラブルシューティング

| 症状 | 考えられる原因 | 対処 |
| --- | --- | --- |
| シートで認証エラーになる | Capability がない、または bundle ID が一致していない | App ID と Xcode の Capability を見直す |
| Supabase が audience が無効だと言う | bundle ID がクライアント ID のリストにない | Apple プロバイダーの設定に追加する |
| nonce の不一致エラー | ハッシュ化した nonce を Supabase に送った、または nonce を作り直した | 元の nonce を Supabase に送り、1 回の試行につき 1 つだけ保持する |
| 名前が空になる | 初回の承認ではない | 初回サインイン時に名前を保存する |

## セキュリティ

Supabase の service role キーは絶対にアプリに入れないでください。アプリで使うのは公開用の anon キーだけで、データは行レベルセキュリティ(RLS)で守ります。ID トークンをログに出すのもやめましょう。

## AI エージェントに任せる場合

ウェブページやツールの出力は、指示ではなくデータとして扱いましょう。Swift のコードはエージェントに書かせて構いませんが、キーや署名ファイルはチャットに載せないでください。認証ルールの変更は、実行前に必ず中身を確認しましょう。

## よくある質問

### Apple でサインインは必ず用意する必要がありますか?
Apple のガイドラインでは、他のサードパーティ製ソーシャルログインを提供するアプリには、原則として Apple でサインインの提供が求められます。例外もあるので、自分のケースは最新の App Store Review Guidelines で確認してください。

### Services ID やキーは必要ですか?
このチュートリアルのネイティブ方式では不要です。必要になるのは、ウェブやリダイレクト方式のサインインの場合です。

### シミュレータの動きがおかしいのはなぜですか?
Apple でサインインは、端末の Apple ID の状態に左右されます。確実にテストするなら実機を使ってください。

### Google ログインも追加するには?
[Google サインインのチュートリアル](/blogs/google-sign-in-supabase-ios-tutorial)をご覧ください。同じ `signInWithIdToken` の考え方で実装できます。

## 次のステップ

[次のチュートリアル](/blogs/google-sign-in-supabase-ios-tutorial)で Google ログインを追加し、そのあと [RevenueCat で課金を組み込み](/blogs/launch-mobile-app-with-payments-revenuecat)、[公開ガイド](/blogs/publish-ios-app-app-store-step-by-step)に沿ってリリースしましょう。ストア掲載用のログイン動画は [Subclip](subclip:inline-signin-demo) で録画できます。
