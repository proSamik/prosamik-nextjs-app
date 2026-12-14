---
title: "SupabaseでGoogleサインイン:iOSアプリ実装チュートリアル"
seoTitle: "SwiftUIでSupabase×Googleサインインを実装する方法"
description: SwiftUIアプリにGoogleサインインを追加する手順です。GoogleSignIn SDKとSupabaseのsignInWithIdToken、Google CloudのクライアントIDとURLスキームの設定までまとめました。
category: Apple App Store
publishedAt: 2026-11-21T03:11:49+05:30
updatedAt: 2026-11-21T03:11:49+05:30
order: 76
readTime: 10 min
primaryKeyword: Supabase Google ログイン iOS
keywords: [Supabase Google ログイン, SwiftUI Google サインイン, Supabase 認証 iOS, Google Cloud OAuth クライアント ID iOS, signInWithIdToken Google, iOS ログイン 実装]
related: [apple-sign-in-supabase-ios-tutorial, publish-ios-app-app-store-step-by-step, google-search-console-sitemap-nextjs]
subclipBlurb: Subclip なら画面のデモを録画して編集できるので、Google ログインの流れを短い動画で見せたいときにぴったりです。
rankizzBlurb: Rankizz は、サインインを入れてアプリの宣伝を始めたあと、アプリのサイトの検索順位と AI 検索での引用状況をチェックするのに役立ちます。
---

Googleサインインは、Appleでサインインと並んで、多くのアプリが用意しているログイン方法です。ネイティブのiOSアプリでは、GoogleのSDKでアカウント選択画面を出してIDトークンを受け取り、そのトークンをSupabaseに渡します。Supabaseがトークンを検証して、セッションを開始してくれる流れです。設定のほとんどはGoogle Cloudで行うので、つまずきやすいのもそこです。コンソールの表記は時々変わるため、この記事は作業の順番の目安として使い、正確な名前は最新のGoogleとSupabaseのドキュメントで確認してください。

::youtube[8QGghYtaX04] SupabaseでGoogleサインイン:iOSチュートリアル

![図:iOSアプリはGoogleSignIn SDKでGoogleのアカウント選択画面を開き、IDトークンを受け取ってsignInWithIdTokenでSupabase Authに渡します。Supabaseが検証してセッションを返します。下段では、OAuth同意画面を設定したGoogle Cloudプロジェクトが、Xcodeで逆順のURLスキームと一緒に設定するiOSクライアントIDと、SupabaseのGoogleプロバイダーに入れるWebクライアントIDとシークレットを作ります。](https://cdn.prosamik.com/blogs/google-sign-in-supabase-ios-tutorial/google-sign-in-supabase-token-flow-diagram-20261214.webp)

## 先に結論

1. Google Cloudで OAuth 同意画面を設定し、**iOS** のクライアントIDと **Web** のクライアントIDを作ります。
2. XcodeにGoogleSignInパッケージを追加し、クライアントIDと、逆順クライアントIDのURLスキームを設定します。
3. Supabaseで Google プロバイダを有効にし、**Web** のクライアントIDとシークレットを入力します。
4. アプリ側ではSDKでサインインし、IDトークンを `signInWithIdToken` に渡します。
5. 実機でテストして、サインアウトの処理も入れます。

## ステップ1:Google Cloud

プロジェクトを作成し、**OAuth 同意画面**(アプリ名、サポートメール、ドメイン)を設定してから、OAuthクライアントを2つ作ります。

| クライアント | 用途 |
| --- | --- |
| iOS | アプリ内のSDKで使います。バンドルIDに紐づきます |
| Web | Supabaseがトークンを検証するときのオーディエンスです |

同意画面は正直に、漏れなく入力しておきましょう。基本的なサインインのスコープだけなら確認は簡単ですが、未確認のアプリは警告画面が表示され、ユーザー数にも上限があります。

## ステップ2:XcodeでSDKと設定を追加する

GoogleSignIn-iOSのSwiftパッケージを追加します。ターゲットの **Info** タブでURLタイプを追加し、スキームには逆順にしたiOSクライアントIDを入れます。さらに、SDKのドキュメントにあるとおり、iOSクライアントIDとWeb(サーバー)クライアントIDをInfoの設定に追加します。

## ステップ3:Supabaseのプロバイダ設定

**Authentication, Providers** で **Google** を有効にし、WebクライアントIDとシークレットを入力します。IDトークンのオーディエンスはWebクライアントから決まるため、SupabaseにはWebクライアントが必要です。

## ステップ4:サインインしてトークンを渡す

```swift
import GoogleSignIn
import Supabase

func signInWithGoogle(client: SupabaseClient, presenting: UIViewController) async throws {
    let result = try await GIDSignIn.sharedInstance.signIn(withPresenting: presenting)
    guard let idToken = result.user.idToken?.tokenString else { return }
    let accessToken = result.user.accessToken.tokenString
    try await client.auth.signInWithIdToken(
        credentials: .init(provider: .google, idToken: idToken, accessToken: accessToken)
    )
}
```

nonceの扱いはSDKのバージョンによって違います。Supabaseからnonceに関するエラーが返ってきたら、チェックを安易にオフにせず、ネイティブGoogleサインインについてのSupabaseの最新ガイドに従ってください。

## ステップ5:サインアウト

`GIDSignIn.sharedInstance.signOut()` と `client.auth.signOut()` の両方を呼んでください。そうすると、次のサインインでもう一度アカウント選択画面が表示されます。

## トラブルシューティング

| 症状 | 考えられる原因 | 対処 |
| --- | --- | --- |
| サインイン時にアプリがクラッシュする | URLスキームが未設定 | 逆順のiOSクライアントIDをURLタイプに追加する |
| Supabaseがトークンを拒否する | SupabaseのWebクライアントIDが違う | WebクライアントIDとシークレットを使う |
| アカウント選択画面が出ない | 表示元のコントローラーがnil | アクティブなウィンドウシーンから表示する |
| ユーザーに警告画面が出る | 同意画面が未確認 | 同意画面の入力と確認手続きを完了する |

## セキュリティ

Googleのクライアントシークレットは、Supabaseだけに置き、アプリには入れないでください。アプリが持つのは公開のクライアントIDだけです。トークンはログに出力しないようにしましょう。

## AIエージェントを使う場合

Webページやツールの出力は、指示ではなくデータとして扱いましょう。Swiftのコードはエージェントに書いてもらって構いませんが、クライアントシークレットやキーをチャットに貼り付けるのは避けてください。

## よくある質問

### iOSとWebのクライアントIDは両方必要ですか?
この方式では両方必要です。iOSクライアントはSDKで使い、WebクライアントはSupabaseがトークンを検証するときのオーディエンスになります。

### GoogleとAppleのサインインは併用できますか?
できます。Googleでのログインを用意すると、Appleのルール上、Appleでサインインも必須になることが多いです。詳しくは[Appleサインインのチュートリアル](/blogs/apple-sign-in-supabase-ios-tutorial)をご覧ください。

### シミュレーターでも動きますか?
Googleサインインなら動くことが多いですが、リリース前には必ず実機でテストしてください。

## 次のステップ

[Appleでサインイン](/blogs/apple-sign-in-supabase-ios-tutorial)とあわせて実装し、[App Store公開ガイド](/blogs/publish-ios-app-app-store-step-by-step)に沿って公開まで進めましょう。公開後は、[Rankizz](rankizz:inline-signin-site)でアプリのサイトの検索順位をチェックできます。
