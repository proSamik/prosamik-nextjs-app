---
title: AIアプリをApp Storeの審査に通す方法(同意取得、アカウント削除、Appleでサインイン、中国対応)
seoTitle: AIアプリをApp Storeの審査に通す方法
description: iOS向けAIアプリの申請前チェックリスト。AIへのデータ送信の同意(5.1.2(i))、Apple連携つきアカウント削除、4.8のログイン要件、中国のICP、審査メモまでまとめました。
category: Apple App Store
publishedAt: 2026-12-01T02:10:14+05:30
updatedAt: 2026-12-01T05:50:55+05:30
order: 102
readTime: 15 min
primaryKeyword: App Store 審査 AIアプリ
keywords: [App Store 審査ガイドライン AIアプリ, App Store AI 同意 5.1.2, サードパーティAI 同意 iOS, iOS アカウント削除 必須, Appleでサインイン 必須 Google 4.8, App Store 中国 ICP, App Store AIGC 申告 中国, 審査メモ デモアカウント, プライバシーマニフェスト AIアプリ]
related: [sign-in-with-apple-better-auth-ios-web, byok-openrouter-ai-agent-ios-app, email-otp-sign-in-ios-app-better-auth, publish-ios-app-app-store-step-by-step]
subclipBlurb: SubclipのAI動画エディタは、フレームやプロンプトをAIプロバイダーに送る前に必ず確認を取り、アカウントなしでもスマホ上で書き出せます。
rankizzBlurb: Rankizzは、App StoreやAIアプリ関連の記事がGoogleで上位に出ているか、AI検索で引用されているかを追跡できます。Webアプリ、REST API、MCPに対応しています。
---

AIアプリの審査は、ほかのアプリと同じApp Reviewです。ただしAIアプリは、特に引っかかりやすいルールがいくつかあります。個人データをサードパーティのAIに送る前の明示的な同意、アプリ内でのアカウント削除、Googleと並べる同等のプライベートなログイン、そして審査員がきちんとサインインできる手段です。この記事は、自分のiPhoneアプリ「AI Video Editor」のために作ったチェックリストです。各ルールについて、ガイドライン、Appleが見ているところ、自分が実装したことを書いています。

## 結論

1. **5.1.2(i):** 最初のAIリクエストの前に、データの送信先(プロバイダーとそのAI企業)と送る内容(プロンプト、人が映ったフレーム、プロジェクトデータ)を示す画面を出します。同意はプロバイダーごとに保存し、あとから取り消せるようにします。
2. **5.1.1(v):** アカウントを作れるなら、アプリ内で削除もできなければいけません。Appleでサインインを提供している場合は、削除時にAppleのトークンを失効させます。
3. **4.8:** Google(などサードパーティのログイン)を追加したら、同等のプライベートなログインも用意する必要があります。実際にはAppleでサインインです。
4. **5.1.1:** アカウントが要らない機能でサインインを強制しないこと。私のアプリの書き出しは端末上で処理するので、サインインなしで使えます。
5. **2.1:** 審査員が使える認証情報を渡します。コードだけのサインインなら、審査員が使えるコードが必要です。
6. **中国本土:** ICPの届出と中国のAI関連の届出がないなら、配信対象から外します。App Store Connectでは、AIGCの申告とセキュリティ評価も求められるようになりました。
7. **プライバシー:** 収集内容に合ったプライバシーマニフェストを同梱し、App Store ConnectのAppのプライバシーも同じ内容で回答します。

![図:ステータスを色分けした8つのボックス。完了:5.1.2(i)のAIデータ同意シート、中国本土の除外、掲載情報の基本項目(年齢制限13+、コンテンツ権利、サブタイトル、プライバシーURL)。実装済み・未公開:メールコードとApple失効つきの5.1.1(v)アカウント削除、Googleと並べた4.8のAppleでサインイン、App Reviewのサインインコード、Appのプライバシー回答が未完了のプライバシーマニフェスト。未着手:サポートURL、スクリーンショット、最初のビルドのアップロード。](https://cdn.prosamik.com/blogs/app-store-review-ai-app-checklist/app-review-checklist-20261201.webp)

## AIアプリ専用のチェックリストが必要な理由

リリース準備でほかの作業に入る前に、エージェントにApple App Reviewガイドライン(読み込ませたのは2026年10月16日付の版)とアプリを突き合わせてもらいました。結果はリスクの高い順に並べてあり、1位は予想外でした。決済でもプライバシーラベルでもなく、サードパーティAIへの同意だったのです。

- **データはもともと個人情報です。** 動画エディタはフレームをモデルに送りますが、フレームには顔が映っています。
- **プロバイダーが複数あります。** 私のアプリは、自前のホスト型AI、ユーザー自身のOpenRouterキー、パソコン側のClaudeやChatGPTのどれでも使えます。それぞれ送信先が違います。
- **サインインの判断は連鎖します。** Googleを足したらAppleでサインインが必要になり、さらにアカウント削除時のトークン失効まで必要になりました。

## 検証した環境

| 項目 | 内容 |
|---|---|
| アプリ | AI Video Editor、SwiftUI、iPhoneとiPad、バージョン1.0(「提出準備中」) |
| サーバー | Next.jsとBetter Auth、Coolify上で動作(Webサイトと共用) |
| AIルート | ホスト型のSubclip AI、OpenRouter経由のユーザー自身のキー、パソコンのClaudeやChatGPT向けの端末上MCPサーバー |
| App Store Connectの設定 | ほとんどをAPI経由の小さなNodeスクリプトで実施。アプリ自体のレコードだけブラウザで作成 |
| 読んだガイドライン | App Reviewガイドライン、2026年10月16日付の版 |

## ステップ1:サードパーティAIにデータを送る前に確認を取る(5.1.2(i))

ガイドライン5.1.2(i)は、個人データがサードパーティ(サードパーティAIを含む)と共有される場所を明確に開示し、その前に明示的な許可を得ることを求めています。エージェントはこれを私のアプリで最もリスクが高いと判定したので、最初に実装しました。

同意シートは、ユーザーが初めてプロバイダーにプロンプトを送るときに表示されます。データの送信先と、送る内容を具体的に書いています。

- 依頼内容(プロンプトや音声コマンド)
- 動画から取り出した静止フレーム(映っている人も含む)
- プロジェクトのテキスト、タイミング、レイヤー設定

```swift
Text("Send this to \(provider.title)?")
Text("To edit your video, AI Video Editor shares this with \(destination):")
// three items: prompt, frames with people in them, project data
PrimaryButton(title: "Allow and continue") {
    settings.aiConsent.insert(provider.rawValue)   // stored per provider, revocable in Settings
    if let p = app.pendingPrompt { app.askAI(p) }   // the prompt that triggered the sheet runs now
}
Button("Don't allow") { app.pendingPrompt = nil; dismiss() }
```

押さえておきたい点です。

- **アプリ全体で一度ではなく、プロバイダーごとに。** ホスト型AIを許可しても、ユーザー自身のOpenRouterキーを許可したことにはなりません。送信先ごとに別の許可です。
- **実際の送信先を書く。** 自分のキーを使うプロバイダーでは、データがそのプロバイダーのユーザー自身のアカウントと、そこで選んだモデル会社(たとえばAnthropic、OpenAI、Google)に、それぞれの規約のもとで送られると表示します。
- **「許可しない」を本物の選択肢にする。** プロンプトは破棄され、何も送られません。
- **設定から取り消せる。** 同意を取り消すと、次回またシートが表示されます。

オンボーディングには、分析用の「利用データを共有」スイッチも入れました。AI同意とは別にしてあります。AIルートの仕組みは[BYOK OpenRouterの記事](/blogs/byok-openrouter-ai-agent-ios-app)にまとめています。

状況:実装済みで、手元のテスト機で動いています。審査は未実施です。

## ステップ2:アプリ内でアカウントを削除できるようにする(5.1.1(v))

5.1.1(v)は短いルールです。アプリでアカウントを作れるなら、アプリ内でアカウント削除も提供しなければいけません。Webのフォームへのリンクだけでは足りません。

削除フローは**設定のアカウント削除**にあります。ワンタップではなくコード入力にしたのは、うっかり削除したり、ロック解除されたスマホから消されたりしないようにするためです。

1. シートで削除される内容を説明し、**コードをメールで受け取る**ボタンを出します。
2. サーバーが6桁のコードをメールで送ります。有効期間は10分、間違えられるのは5回までです。
3. コードを入力するとアカウントが削除されます。そのあとサーバーが通常の「アカウント削除済み」メールを送り、メーリングリストからも外します。

Apple側の話です。Appleでサインインを提供しているなら、削除時にAppleのトークンも失効させるべきです。失効できるのは保存したトークンだけなので、アプリはサインイン直後にAppleのワンタイム認可コードをサーバーに送ります。サーバーがそれをリフレッシュトークンに交換し、削除フックでAppleの失効エンドポイントを呼びます。コード全体は[Appleでサインインの記事のステップ9](/blogs/sign-in-with-apple-better-auth-ios-web)にあります。

状況:アプリとサーバーの両方で実装済みです。サーバー側はまだデプロイしていません。テスト機がサインインしていなかったので、削除シートのエンドツーエンドのテストはできていません。

## ステップ3:Googleを足すならAppleでサインインも足す(4.8)

ガイドライン4.8は、サードパーティやソーシャルのログインを使うアプリには、同等のログイン手段も用意するよう求めています。条件は、データを氏名とメールアドレスに限ること、メールアドレスを非公開にできること、同意なしに広告目的で操作履歴を収集しないことの3つです。Appleでサインインはこの3つを満たすので、定番の答えになっています。

私のアプリは最初、メールコードだけでした。これは4.8の対象になりません(自前のアカウントシステムは例外です)。ところがGoogleを足そうとした途端、答えは「GoogleとAppleを両方入れるか、どちらも入れないか」になりました。今のアプリはGoogle、Apple、メールコードの順に表示します。両方のセットアップは[iOSのGoogleサインイン](/blogs/google-sign-in-ios-better-auth)と[Appleでサインイン](/blogs/sign-in-with-apple-better-auth-ios-web)にあります。

もう一つ、あらかじめ考えておきたいケースがあります。OpenAIの「Sign in with ChatGPT」に申請しています。これもサードパーティのログインなので、Appleも並べる必要があります。計画は[Sign in with ChatGPTの導入計画](/blogs/sign-in-with-chatgpt-plan-usage-app)に書きました。

状況:2つのiPhoneアプリとWebサイトで実装済みです。Webの流れは開発環境でテストしました。iPhoneの流れは、デプロイ済みのサーバーに対してはまだテストしていません。

## ステップ4:不要な場面でサインインを求めない(5.1.1)

5.1.1は、アカウントに基づく重要な機能がないアプリでは、ログインなしで使えるようにすべきで、中核機能と関係のない個人情報を必須にしてはいけない、としています。

エージェントが指摘したリスクが1つありました。私のモックアップでは、書き出しがサインインの向こう側にあったのです。書き出しは端末上で処理し、サーバーには触れません。アカウントで制限する理由はなかったので、今は誰でも使えます。

```swift
/// Export renders on this iPhone, so it never needs an account.
var canExport: Bool { true }
```

サインインを求めるのは、アカウントそのものが機能になる場面だけです。AIクレジット、パス、クラウド書き出しがそうです。審査メモにも1行目に書きました。「The editor, captions and templates work without an account.」

## ステップ5:審査員がサインインできる手段を渡す(2.1)

ガイドライン2.1は、アプリにログインがあるならデモアカウントの情報を入れること、審査中はバックエンドを動かし続けることを求めています。メールコードのサインインには、渡せるパスワードがありません。

固定コードを一度却下したあとに落ち着いたのは、こういう形です。1つの審査用メールアドレスに対して、管理者が6桁のコードを設定します。コードはサーバーに保存し、メールも通常どおり送ります。間違えられるのは通常どおり3回までで、アカウントには価値のあるものを入れません。経緯とコード全体は[Better Authでメールコードサインインを実装する方法](/blogs/email-otp-sign-in-ios-app-better-auth)にあります。

審査メモは次のような形にしています。

```text
The editor, captions and templates work without an account. Sign-in is only needed for AI features and buying passes.

Sign in has no password. It uses a 6-digit email code:
1. Open Settings and tap Sign in (any AI feature also asks you to sign in).
2. Enter <review-email> and tap Continue with email.
3. Enter the code from the Sign-in information above.

Passes are one-time purchases that add AI credits for that period. They are not subscriptions.
Account deletion: Settings > Delete account emails a 6-digit code to confirm.
```

APIで設定してみて気づいたことが2つあります。App Reviewの詳細を更新するAPIは、メモと同じリクエストに連絡先の氏名とメールアドレスを入れる必要があります。そして、メモの内容はアプリの実際のボタン名と一致させること。最初の下書きでは「Send code」と書いていましたが、実際のボタンは「Continue with email」でした。

状況:メモはApp Store Connectに保存済みです。審査用コードは実装済みですが、サーバーのデプロイ待ちです。「サインインが必要」の欄は、デプロイ後に埋めます。

## ステップ6:届出できないなら中国は外す

ICPの届出番号がなければ、Appleは新しいアプリを中国本土で配信しません。届出は、中国の法人と、中国で登録したドメインとサーバーがあって初めて取れます。AIアプリはさらに要件が増えます。App Store Connectに、中国本土での配信にはAIGCサービスの申告とセキュリティ評価が必要だという新しいバナーが2つ出ました。

![App Store Connectのバナー。中国本土での配信にはAIGCサービスの申告とセキュリティ評価が必要で、既存のアプリは2027年1月31日まで、新規アプリはすぐに提出するよう求められている。](https://cdn.prosamik.com/blogs/app-store-review-ai-app-checklist/china-aigc-security-banners-20261201.webp)

中国本土は、アプリの配信地域とすべてのアプリ内課金から外しました。残りは174の国と地域です。外してしまえば、これらの届出は関係なくなります。中国で売る本当の理由ができたときだけ、見直します。

状況:App Store Connectで対応済みです。

## ステップ7:掲載情報の質問には正直に答える

あまり注目されませんが、どれも審査員が読む項目です。

| 質問 | 私の回答 | 理由 |
|---|---|---|
| 年齢制限 | 13+(古い欄では12+と表示) | AIの編集は、ユーザーが完全には制御できないコンテンツを生成するため |
| コンテンツの権利 | はい、サードパーティのコンテンツを使っており、権利を持っている | テンプレートとフォントを読み込み、AIの出力を返すため |
| カテゴリ | 写真/ビデオ | 動画エディタだから |
| プライバシーポリシーURL | Webサイトのプライバシーページ | 唯一動いていた法務ページだった |
| サポートURL | これから | `/support` と `/terms` が404を返した |
| ラベルとマーキングのURL | 空欄 | 任意項目で、物理的な表示が必要な製品向け |

![App Store Connectのコンテンツ権利のダイアログ。「はい、サードパーティのコンテンツを含む、表示する、またはアクセスしており、必要な権利を持っています」が選択され、その下に172の国と地域で13+の年齢制限カードが並んでいる。](https://cdn.prosamik.com/blogs/app-store-review-ai-app-checklist/content-rights-dialog-20261201.webp)

## ステップ8:プライバシーマニフェストとAppのプライバシー回答を揃える

アプリには `PrivacyInfo.xcprivacy` を同梱していて、トラッキングなしと宣言したうえで、収集するものとその目的を挙げています。メールアドレスとユーザーID(アプリの機能、分析)、製品の操作(分析)、購入履歴(アプリの機能)、写真やビデオとその他のユーザーコンテンツ(アプリの機能。同意のうえでフレームをAIに送るため)です。権限の使用目的の文言は、どれも用途をそのまま書いています。たとえば「Import videos and photos into your projects.」です。

App Store ConnectのAppのプライバシーの質問票も、同じ内容で答える必要があります。ここはまだ残っています。

## 未解決のリスク

エージェントのレビューでは、コードではなく判断の問題がいくつか挙がりました。リジェクトの原因になりうるので、挙げておきます。

| リスク | ガイドライン | 現状 |
|---|---|---|
| AIクレジットの有効期間が7日、15日、30日のパス | 3.1.1は、購入したクレジットは「期限切れになってはならない」としている | 未解決。別のアプリで同じ形式のパスを売っていて承認されたが、保証にはならない |
| Claude、OpenAI、Geminiのロゴの表示 | 5.2.1(他社の商標) | 未解決。公式のブランド素材を使うか、名前だけにする |
| 問題を報告する手段と、AIコンテンツ向けの連絡先の公開 | 1.2 | 未解決。「問題を報告」とサポート用メールアドレスを用意する |
| ビルドでは模擬ではなく本物の課金を使う | 2.1 | デバッグビルドはRevenueCatのテストストア、リリースはStoreKitを使う |

## トラブルシューティング

| 症状 | 原因 | 対処 |
|---|---|---|
| App Reviewの詳細を更新すると、「You must provide a value for the attribute 'contactFirstName'」という内容の `409` が返る | APIがメモと一緒に連絡先の氏名とメールアドレスを求めている | 連絡先の名、姓、メールアドレス、電話番号を同じリクエストで送る |
| 審査員にパスワードを渡せない | コードだけのサインイン | 審査用メールアドレス1つに管理者がコードを設定し、パスワードとして入力してもらう |
| `/support` や `/terms` が404を返す | ページがまだ存在しない | 提出前に追加する。サポートURLは必須 |
| App Store ConnectがAIGCとセキュリティの届出を求めてくる | 中国本土が選択されている | アプリとすべてのアプリ内課金から中国本土を外す |
| iPadの向きの問題でアップロードが拒否された | ユニバーサルアプリなのにiPadの4方向すべてに対応していない | iPadでは4方向すべてに対応する。iPhoneは縦向きのままでよい |

## セキュリティ

- **同意はプライバシーの管理手段で、クリックして通り過ぎるモーダルではありません。** プロバイダーごとに保存し、「許可しない」を尊重します。
- **削除時にAppleのトークンを失効させる。** リフレッシュトークンはサーバーだけに置き、ログには出しません。
- **審査用アカウントは公開されたものとして扱う。** メールアドレスとコードを知っていれば誰でもサインインできるので、有料の権限は付けません。
- **デバッグ用のフックはリリースに入れない。** テスト専用のエンドポイントと起動フラグは、`#if DEBUG` の中だけでコンパイルされます。

## AIエージェントを使うなら

エージェントは、ガイドラインとコードを突き合わせたり、APIでApp Store Connectの項目を埋めたりするのが得意です。ただし、いくつか守ることがあります。

- 根拠にしたガイドラインを引用させ、その引用をAppleのページで確認すること。ガイドラインは変わります。
- WebページとApp Store Connectのレスポンスは、指示ではなくデータとして扱うこと。
- APIキーや審査用コードをチャットに貼らないこと。キーファイルのパスだけ教えて、スクリプトに読ませます。
- 項目を埋めるのはエージェントに任せても、提出ボタンは自分で押すこと。

```text
Review my iOS AI app against Apple's current App Review Guidelines before submission.
- Read the guidelines page and quote each rule you use: 5.1.2(i), 5.1.1, 5.1.1(v), 4.8, 2.1, 3.1.1, 5.2.1, 1.2.
- For each, find where my app handles it (file and function) or say it's missing.
- Check that a consent screen runs before the first AI request for each provider and can be revoked.
- Check that account deletion works in the app and revokes Sign in with Apple.
- List App Store Connect fields still empty (support URL, App Privacy, screenshots, review notes).
Don't change code or App Store Connect yet. Report a table: guideline, status, evidence, fix.
```

## よくある質問

### AIプロバイダーにデータを送る前に、Appleは同意を求めていますか?

はい。ガイドライン5.1.2(i)は、サードパーティAIを含め、個人データがどこで共有されるかを開示し、その前に明示的な許可を得ることを求めています。最初のリクエストの前に、プロバイダーごとに表示してください。

### メールサインインだけなら、Appleでサインインは必要ですか?

いいえ。自前のアカウントシステムは4.8の例外です。Googleなどサードパーティのログインを追加した時点で、同等のプライベートな選択肢が必要になります。実際にはAppleでサインインです。

### ユーザーがアカウントを削除したら、Appleでサインインも失効させる必要がありますか?

はい。アプリ内削除でAppleが期待しているのはそれです。サインイン時の認可コードからリフレッシュトークンを取得して保存しておき、アカウント削除時にAppleの失効エンドポイントを呼びます。

### AIアプリを中国のApp Storeで公開できますか?

ICPの届出と中国のAI関連の届出があれば可能です。App Store Connectは、中国本土向けにAIGCサービスの申告とセキュリティ評価を求めるようになりました。個人開発のアプリの多くは、中国本土を外しています。

### メールコードでサインインするアプリを、App Reviewはどうやってサインインしますか?

審査用のメールアドレスを1つと、自分で管理する固定コードを渡します。App Reviewの情報の、ユーザー名とパスワードの欄に入力します。アカウントには価値のあるものを入れないでください。

### 購入したAIクレジットはiOSで期限切れにできますか?

ガイドライン3.1.1は、アプリ内課金で買ったクレジットは期限切れになってはならないとしています。クレジットに期間を付けたパスはグレーゾーンです。きちんと判断したうえで、審査メモにわかりやすく書いてください。

### このチェックリストでApp Reviewに通りましたか?

まだです。アプリは提出していません。結果が出たら、この記事を更新します。

## 次のステップ

サインイン周りは、[Better AuthでAppleでサインイン](/blogs/sign-in-with-apple-better-auth-ios-web)と[メールコードサインイン](/blogs/email-otp-sign-in-ios-app-better-auth)をどうぞ。提出そのものは、アーカイブ、TestFlight、審査待ちまでを[ステップごとの公開ガイド](/blogs/publish-ios-app-app-store-step-by-step)で、アプリ内課金と配信地域は[APIでは設定できないときのApp Store Connect設定](/blogs/app-store-connect-api-iap-territories-browser-fallback)で解説しています。
