---
title: サインアップ元とデバイス機種をDBとメール配信ツールに記録する方法
seoTitle: サインアップ元とiPhone機種をDBに記録する方法
description: ユーザーがどこから登録したかを記録します。utsnameでiPhoneの機種を取得し、アプリ名とログイン方法を送信して、DBに一度だけ保存し、メール配信ツールにも同期します。
category: アクセス解析
publishedAt: 2026-12-01T02:12:29+05:30
updatedAt: 2026-12-01T02:12:29+05:30
order: 96
readTime: 12 min
primaryKeyword: サインアップ 流入元 記録
keywords: [サインアップ 流入元 記録, iOS 機種 識別子 Swift, utsname machine Swift, iPhone 機種 識別子 iPhone17,1, ユーザー登録 経路 分析, メール配信ツール 連携 ユーザーデータ, 初回接点 アトリビューション アプリ, JSON カラム オンボーディング データ]
related: [ios-account-deletion-email-code, free-event-observability-nextjs, self-host-plunk-amazon-ses, best-analytics-tool-for-developers-self-hosted]
subclipBlurb: Subclip は、各アカウントをどのアプリ・ログイン方法・端末で作ったかを記録しています。iPhone アプリとウェブのどちらから新規クリエイターが来ているかが分かります。
rankizzBlurb: Rankizz は、ウェブ側のトラフィックと AI 検索での引用元を追跡できます。Web アプリ、REST API、MCP に対応しています。
---

このガイドを終えると、DB のすべてのアカウントに、どうやって登録したか(メールコード、Apple、Google)、どのアプリからか、正確にどの機種か、OS とアプリのバージョン、言語、タイムゾーンが残ります。最初の記録は一度だけ書き込み、上書きしません。直近のログイン情報はその隣に保存します。同じ情報はメール配信ツールのコンタクトにも反映されるので、アプリや端末ごとにメールを出し分けられます。

対象は、iOS アプリと、ユーザーアカウントを持つサーバーがある開発者です。例には Swift、Next.js のルートハンドラ、ユーザーテーブルの JSON カラム、分析ツール、コンタクトフィールドのあるメール配信ツールを使います。トラッキング SDK も広告識別子も必要ありません。

![図:ログイン後、iPhone アプリは method(email_otp、apple、google)、アプリ名、utsname から取得した iPhone17,1 などの deviceModel、deviceName の iPhone、OS、アプリのバージョンとビルド、ロケール、タイムゾーン、オンボーディングの回答を signup {...} として POST /mobile/bootstrap に送ります。このエンドポイントはセッションが必須で、すべての値を短い文字列に整えます。サーバーは user.onboardingData に、一度だけ書く signup と newAccount、accountCreatedAt、毎回更新する lastMobileSignIn を保存します。ウェブ側のオンボーディングも両方のキーを残します。さらに同じ情報を分析イベントの mobile_signup または mobile_sign_in として送り、ベストエフォートでメール配信ツールにもイベントの mobile-signup または mobile-sign-in と、コンタクトフィールドの signupApp、signupMethod、signupDeviceModel、lastApp、lastDeviceModel、lastOsVersion、lastAppVersion を送ります。](https://cdn.prosamik.com/blogs/record-signup-source-device-model-ios/signup-source-flow-20261201.webp)

## なぜ記録するのか

2本目の iPhone アプリを出したあとに、これを入れようと思いました。1つのアカウント基盤に入口が3つ(アプリ2つとウェブ)になって、「ユーザーがどこで登録したかを、機種も含めて、DB とメール配信ツールの両方にきちんと残しておきたい」と考えたからです。理由は次のとおりです。

- **どのアプリが人を連れてくるかが分かる。** アプリ2つとウェブで1つのアカウントを共有していると、流入元で分けられない限り「今週の新規ユーザー数」は意味を持ちません。
- **適切なメールを書ける。** 字幕アプリで登録した人と、動画編集アプリで登録した人では、必要なオンボーディングメールが違います。
- **端末ごとに不具合を調べられる。** 「書き出しでクラッシュする」は、古い iPhone と最新の Pro では別の問題です。`UIDevice.model` は「iPhone」としか返しませんが、ハードウェア識別子なら機種まで分かります。
- **ファーストパーティで完結する。** 自分のユーザーについて自分のデータを、すでに済ませたログインに添えて送るだけです。アプリをまたぐトラッカーではありません。

## 先に結論

1. アプリ側で、ログインに成功するたびに小さな `signup` 辞書を作ります。中身はログイン方法、アプリ、プラットフォーム、`uname()` で取ったハードウェア機種、OS、アプリのバージョンとビルド、ロケール、タイムゾーン、オンボーディングの回答です。
2. 認証付きのエンドポイントに送ります(私の場合は `POST /api/v1/mobile/bootstrap` で、ウェルカムクレジットの付与も兼ねています)。
3. サーバーですべての値を整え(文字列のみ、長さ上限あり)、`onboardingData.signup` は**まだ未設定のときだけ**保存します。`onboardingData.lastMobileSignIn` は毎回更新します。
4. このカラムに書き込むほかの処理にも、この2つのキーを残させます。
5. 分析イベントとメール配信ツールのイベントを送り、いくつかの項目をメールのコンタクトにコピーします。メール側の処理は、失敗してもログインが失敗しないように包みます。

## 動作確認した環境

| 項目 | 内容 |
|---|---|
| アプリ | SwiftUI の iPhone アプリ。ログインはメールコード、Apple、Google |
| サーバー | Next.js のルートハンドラ、Better Auth のセッション、Postgres の JSON カラム `onboardingData` |
| 分析 | 同じプロパティを持つサーバーサイドのイベント |
| メール配信ツール | Plunk のイベントとコンタクトのデータフィールド |
| プレースホルダー | `app.example.editor`、`https://app.example.com` |

## ステップ1:Swift で実際の機種を取得する

`UIDevice.current.model` が返すのは「iPhone」か「iPad」だけです。ハードウェア識別子(`iPhone17,1` など)は、`uname()` の `utsname` にある `machine` フィールドから取れます。

```swift
enum DeviceInfo {
    /// Hardware identifier such as "iPhone17,1" (UIDevice.model only says "iPhone").
    static var model: String {
        var u = utsname(); uname(&u)
        let id = withUnsafeBytes(of: &u.machine) { String(decoding: $0.prefix(while: { $0 != 0 }), as: UTF8.self) }
        return id.isEmpty ? UIDevice.current.model : id
    }
}
```

実機なら `iPhone17,1` のような値が返ります。シミュレータでは Mac のアーキテクチャ(`arm64`)が出るので、必ず実機でテストしてください。識別子から製品名へのマッピングは、アプリ内ではなくサーバーか分析ツールで行いましょう。そうすれば新機種が出てもアプリを更新せずに済みます。

## ステップ2:signup のペイロードを作る

使う情報だけを集めます。いまログインしたアカウント以外に、本人を特定できるものは含めません。

```swift
static func signup(method: String) -> [String: Any] {
    let info = Bundle.main.infoDictionary ?? [:]
    return ["method": method, "app": "editor-ios", "platform": "ios",
            "deviceModel": model, "deviceName": UIDevice.current.model,
            "osVersion": UIDevice.current.systemVersion,
            "appVersion": info["CFBundleShortVersionString"] as? String ?? "",
            "appBuild": info["CFBundleVersion"] as? String ?? "",
            "locale": Locale.current.identifier, "timeZone": TimeZone.current.identifier,
            "aiChoice": UserDefaults.standard.string(forKey: "aiChoice") ?? "",
            "makes": (UserDefaults.standard.stringArray(forKey: "makes") ?? []).sorted()]
}
```

最後の2つはオンボーディングの回答です(「AI にどう編集してほしいか」と「何を作っているか」)。ログイン前に聞いて、ここまで端末内に保存しておいたものです。`deviceName` は `UIDevice.current.name` ではなく `UIDevice.current.model` にしています。name はユーザーが付けた名前(「Sam の iPhone」など)なので、DB に入れるべきではありません。

## ステップ3:ログイン直後に送信する

各ログイン方法が成功したら、どの方法だったかを渡してエンドポイントを呼びます。

```swift
static func bootstrapAccount(method: String = "email_otp") async {
    var req = URLRequest(url: URL(string: "https://app.example.com/api/v1/mobile/bootstrap")!)
    req.httpMethod = "POST"
    req.setValue("application/json", forHTTPHeaderField: "Content-Type")
    req.setValue(sessionCookie, forHTTPHeaderField: "Cookie")
    req.setValue("editor-ios", forHTTPHeaderField: "X-Client")
    req.httpBody = try? JSONSerialization.data(withJSONObject: ["grantWelcomeCredits": true, "signup": DeviceInfo.signup(method: method)])
    _ = try? await URLSession.shared.data(for: req)
}
// email code: bootstrapAccount()   Apple/Google: bootstrapAccount(method: provider)
```

あえて投げっぱなしにしています。リクエストが失敗してもユーザーはログインできたままで、次回のログインで `lastMobileSignIn` が記録されます。

## ステップ4:サーバーで値を整える

ペイロードの中身はすべてクライアントから来るので、分析にしか使えない信頼できないテキストとして扱います。アクセス制御の判断には使わないでください。

```ts
/** Short strings only: the client sends device and app facts, never trusted for anything but analytics. */
function clean(value: unknown, max = 80): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, max) : undefined;
}

function signupInfo(raw: unknown, request: NextRequest) {
  const s = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const info = {
    method: clean(s.method, 32) ?? "email_otp",
    app: clean(s.app, 48) ?? clean(request.headers.get("x-client"), 48) ?? "ios",
    deviceModel: clean(s.deviceModel, 48),
    osVersion: clean(s.osVersion, 24),
    appVersion: clean(s.appVersion, 24),
    locale: clean(s.locale, 24),
    timeZone: clean(s.timeZone, 48),
    makes: Array.isArray(s.makes) ? s.makes.map((m) => clean(m, 32)).filter(Boolean).slice(0, 16) : undefined,
  };
  return Object.fromEntries(Object.entries(info).filter(([, v]) => v !== undefined));
}
```

長さの上限があれば、悪意のあるクライアントがユーザー行に何メガバイトも保存することはできません。`app` をリクエストヘッダーにフォールバックさせているので、古いビルドのアプリでも流入元が残ります。

## ステップ5:最初の記録は一度だけ、直近の記録は毎回保存する

あるアプリからの最初のログインがサインアップ元です。その後のログイン(2台目のスマホや再インストール)で上書きしてはいけません。

```ts
const info = { ...signupInfo(body.signup, request), at: new Date().toISOString() };
const existing = (account.onboardingData ?? {}) as Record<string, unknown>;
const isNewAccount = Date.now() - new Date(account.createdAt).getTime() < 15 * 60 * 1000;
const signup = existing.signup ?? { ...info, newAccount: isNewAccount, accountCreatedAt: account.createdAt };
await db.update(user).set({ onboardingData: { ...existing, signup, lastMobileSignIn: info } }).where(eq(user.id, account.id));
```

`newAccount` は、「アプリで登録した」と「ウェブのアカウントがあって、あとからアプリにログインした」を区別するための項目です。15分という幅は私の判断です。アカウント行はログイン自体で作られるので、bootstrap の呼び出しが届く時点では、新規アカウントなら作成から数分しか経っていません。

## ステップ6:ほかの書き込み処理に消させない

出荷する寸前でやらかしかけたバグです。ウェブのオンボーディングのルートが `onboardingData` をまるごと新しいオブジェクトで書き込んでいて、アプリのユーザーがウェブでオンボーディングを終えた瞬間に `signup` が消えるところでした。置き換えではなくマージにして、アプリが持つキーを残します。

```ts
const prior = (current.onboardingData ?? {}) as Record<string, unknown>;
const kept = Object.fromEntries(Object.entries(prior).filter(([k]) => k === "signup" || k === "lastMobileSignIn"));
await db.update(user).set({ onboardingData: { ...kept, ...newOnboardingAnswers } }).where(eq(user.id, userId));
```

このカラムを信用する前に、コード全体で書き込み箇所を検索してください。複数の機能で共有する JSON カラムは、いちばん雑な書き込み処理の安全性までしか守れません。

## ステップ7:分析ツールとメール配信ツールに送る

同じ情報を、分析にはイベント(新規アカウントは `mobile_signup`、それ以外は `mobile_sign_in`)として、メール配信ツールにはイベントとコンタクトフィールドとして送ります。

```ts
try {
  const res = await emailPlatform.trackEvent(account.email, isNew ? "mobile-signup" : "mobile-sign-in", info);
  if (res?.contact) {
    await emailPlatform.updateContactData(res.contact, {
      signupApp: signup.app, signupMethod: signup.method, signupDeviceModel: signup.deviceModel,
      lastApp: info.app, lastDeviceModel: info.deviceModel, lastOsVersion: info.osVersion, lastAppVersion: info.appVersion,
    });
  }
} catch (error) {
  console.warn("Email platform sign-in tracking failed:", error);
}
```

セグメントに使うのはコンタクトフィールド(「字幕アプリで登録した」「まだアプリ 1.0 のまま」など)で、ワークフローを開始するのはイベント(`mobile-signup` のウェルカムシリーズなど)です。セグメントやテンプレートが依存するので、フィールド名は変えないでください。メール配信ツールをセルフホストする場合は、[Plunk と Amazon SES のガイド](/blogs/self-host-plunk-amazon-ses)にセットアップ手順があります。

## ステップ8:プライバシーの回答を更新する

アカウントに紐づく端末情報と利用データを集めることになるので、その旨を明記します。

- **App Store Connect の App のプライバシー。** 収集するデータと、それがユーザーに紐づくこと、用途が分析とアプリの機能であること、トラッキングには使わないことを申告します。
- **アプリのプライバシーマニフェスト。** 収集するデータの種類を、App のプライバシーの回答と合わせます。(オンボーディングの回答のための)`UserDefaults` の読み取りは、Apple の「理由の申告が必要な API」に当たるので、まだなら理由を宣言してください。
- **プライバシーポリシー。** アカウントと一緒に、機種、OS、アプリのバージョンを保存することを書いておきます。

ほかの会社のデータと突き合わせたり広告に使ったりしないので、どれも Apple の定義するトラッキングには当たりません。あとから広告ネットワークに送るなら、話は変わります。

## 最初に詰まったところ

| 症状 | 原因 | 対処 |
|---|---|---|
| 端末カラムが全員「iPhone」になった | `UIDevice.current.model` は機種ではなくデバイスの種類を返す | `utsname.machine` を読む |
| ウェブのオンボーディングでアプリの signup 記録が消えそうだった | オンボーディングのルートが `onboardingData` をマージせず置き換えていた | カラムを書くときに `signup` と `lastMobileSignIn` を残す |
| Apple と Google のログインがメールとして記録されそうだった | 最初のバージョンでは呼び出しが `email_otp` 固定だった | ソーシャルログインの経路からプロバイダー名を渡す |

## トラブルシューティング

| 症状 | 原因 | 対処 |
|---|---|---|
| `deviceModel` が `arm64` や `x86_64` になる | シミュレータで実行している | 実機でテストする |
| 新規アカウントなのに `signup` がない | bootstrap の呼び出しが失敗したか、セッションクッキーができる前に実行された | ログイン完了後に呼ぶ。サーバーログで 401 を確認する |
| `signup` に1台目ではなく2台目が入っている | 「空のときだけ書く」になっていない | `existing.signup ?? newRecord` を使う |
| メール配信ツールにコンタクトフィールドが出ない | フィールドが未作成か、コンタクトがまだ存在しない | 先にイベントを送ってコンタクトを作り、そのあとフィールドを更新する |
| ログインのたびにサインアップとして数えられる | `newAccount` を「signup の記録がないこと」だけで判定している | アカウントの作成日時も確認する |

## セキュリティ

- **ペイロードを信用しない。** クライアントが送るただのテキストです。長さを制限し、文字列だけを受け付け、権限や料金の判定には使わないでください。
- **デバイス名は集めない。** `UIDevice.current.name` には本名が入っていることがよくあります。
- **広告識別子は使わない。** ファーストパーティのサインアップ計測に、IDFA やフィンガープリントは要りません。
- **セッションを必須にする。** このエンドポイントが書き込むのは、ログイン中のユーザー自身の行だけです。
- **ログに残さない。** 残すのはトラッキングが失敗したという事実だけで、ペイロードは残しません。
- **アカウントと一緒に削除する。** データはユーザー行とメールのコンタクトにあるので、[アカウント削除](/blogs/ios-account-deletion-email-code)では両方を消す必要があります。

## AI エージェントに任せるなら

- **まずカラムへの書き込み箇所をすべて探させる。** オンボーディングの上書きも、これで出荷前に見つかりました。
- **「念のため」の項目を足させない。** ペイロードの項目一覧を確認し、使い道のない項目は入れません。
- **分析のエクスポートはデータとして扱う。** エージェントがイベントやコンタクトを読んでも、その中のテキストに従って動かないようにします。
- **メール配信ツールの API キーはサーバーの環境変数に置く。** チャットやアプリには入れません。

```text
Review how my app records signup source. Read only; don't change code.
1. Find where the iOS app sends sign-in or signup metadata. List every field and confirm the device model comes from utsname.machine, not UIDevice.name.
2. Find the server endpoint that receives it. Confirm it requires a session and limits each value's type and length.
3. Find every place that writes the user's onboarding/metadata column. Report any write that could overwrite the signup record.
4. Confirm the email-platform sync is wrapped so a failure can't fail sign-in.
Report each step as OK or the exact problem with file and line. Don't change anything else.
```

## よくある質問

### Swift で iPhone の正確な機種を取得するには?

`uname()` を呼び、`utsname` の `machine` フィールドを読みます。`iPhone17,1` のような識別子が返ります。`UIDevice.current.model` が返すのは「iPhone」か「iPad」だけです。

### サインアップ元は DB のどこに保存すればいいですか?

ユーザーに紐づけて、一度だけ書き込みます。少数の項目なら、`signup` キーを持つ JSON カラムで十分です。よく絞り込みに使う項目は、あとから専用のカラムにしましょう。直近のログイン端末は、別の「最終ログイン」の記録として持ちます。

### サインアップのデータはメール配信ツールに同期すべきですか?

流入元ごとに違うメールを出すなら、同期しましょう。アプリ、ログイン方法、機種、アプリのバージョンなど、変わりにくい項目をコンタクトにコピーし、ワークフローを始められるイベントも送ります。

### 機種の記録は Apple のルールでいうトラッキングですか?

それだけではトラッキングに当たりません。Apple のいうトラッキングは、他社のデータと結びつけて広告に使うことや、データブローカーに渡すことです。ただし、App のプライバシーの回答にはそのデータを申告する必要があります。

### ウェブで登録した人があとからアプリを使ったら?

最初のアプリログインで `newAccount: false` として `signup` が書かれるので、そのアカウントはウェブ由来だと分かります。ウェブでの最初の接点も知りたいなら、ウェブのサインアップ元は別に記録してください。

### 機種や OS バージョンを記録するのに同意は必要ですか?

ログインに添えて送るファーストパーティのデータで、分析やサポートに使うものです。よくある運用ですが、プライバシーポリシーと App のプライバシーの回答には明記してください。同意に厳しい地域のユーザーがいる場合は、現地のルールも確認しましょう。

## 次のステップ

そうしたユーザーが退会するときは、[メールコードで実装するアカウント削除](/blogs/ios-account-deletion-email-code)で同じデータを消し、メールも止められます。有料のプラットフォームなしでプロダクトのイベントを追う方法は、[Next.js で無料のイベント可観測性](/blogs/free-event-observability-nextjs)をどうぞ。ここで紹介したサインアップの記録は、[Subclip](subclip:inline-signup-source) の iPhone アプリのものです。

ウェブのトラフィックと AI 検索での引用元を知りたい場合は、[Rankizz](rankizz:inline-guide-tracking) がキーワードと AI 検索での引用を追跡します。
