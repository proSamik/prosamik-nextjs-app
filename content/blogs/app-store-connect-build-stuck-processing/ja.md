---
title: App Store Connect で TestFlight のビルドが「処理中」のまま終わらないときの対処法(やる順番つき)
seoTitle: TestFlight のビルドが何日も「処理中」のまま終わらないときの対処法
description: ビルドが何日も「処理中」のまま?まず自分のアプリを疑い、24 時間待ち、Apple に問い合わせ、最後は二分探索します。私の原因はアプリ内の payload というフォルダでした。
category: Apple App Store
publishedAt: 2026-12-11T23:30:00+05:30
updatedAt: 2026-12-12T22:30:00+05:30
order: 151
readTime: 16 min
primaryKeyword: testflight 処理中 終わらない
keywords: [app store connect 処理中 終わらない, testflight 処理中 終わらない, testflight 処理中 長い, testflight 処理 時間, testflight ビルド 表示されない, app store connect ビルド 表示されない, app store connect processing 終わらない, buildUploads PROCESSING, xcode アップロード 成功 ビルド 出てこない, altool build status, ipa payload フォルダ名, ios ビルド 二分探索, STATE_ERROR.INVALID_STATE build upload]
related: [launch-ios-app-app-store-connect-api-agent, how-to-use-testflight-for-ios-app-testing, xcodegen-ai-coding-agent-project-yml, offline-web-renderer-ios-app-wkwebview, publish-ios-app-app-store-step-by-step]
subclipBlurb: この記事に出てくる 2 つのアプリはどちらも Subclip の iPhone アプリで、処理を止めていたフォルダには Subclip のオフラインレンダラー用のキャプションプリセットとフォントが入っていました。
rankizzBlurb: Rankizz は iOS のトラブルシューティング記事が Google で上位表示されているか、AI 検索に引用されているかを追跡します。同じビルドで詰まっている人に記事が届いているかがわかります。
---

10 日間、App Store Connect にアップロードした TestFlight のビルドはすべて "Processing"(日本語の画面では「処理中」)のまま止まり、二度と出てきませんでした。アプリは 2 つ、アカウントは 1 つ、アップロードは何十回。アップロード自体は毎回成功と表示されます。エラーも警告もメールもありません。Apple Developer Support に聞いても、Developer Forums に書いても、Feedback Assistant に報告しても、理由はわかりませんでした。

原因は、アプリの中にあった `payload` という名前のフォルダでした。これを `bundle-data` に変えたら、2 つのアプリとも直りました。

**12 月 12 日追記:Apple が原因を認めました。** Apple の App Store チームから返信があり、アプリバンドルの実行ファイルと同じ階層に `payload` という名前のフォルダがあると(大文字・小文字は問いません)、処理が内部エラーで失敗するとのことでした。Apple の処理がそのフォルダを、アーカイブ自体の構造と取り違えてしまうためです。対処法は私が見つけたものと同じで、フォルダの名前を変え(`web-assets` などを提案されました)、アプリ内で古い名前を参照している箇所をすべて更新し、新しいビルドをアップロードします。詳しくは [Apple の回答](#apple-の回答) をご覧ください。

この記事の中身は 2 つです。1 つ目は、次にビルドが Processing で止まったときに私がやる順番です。私のように 10 日を無駄にしないためのものです。2 つ目はデバッグの記録で、最小構成のアプリと二分探索で、誰にも見えなかった一単語の問題を見つけるまでの話です。ID とキーはプレースホルダーに置き換えています。

![TestFlight のビルドが Processing で止まったときにやることの順番:アプリを確認する、24 時間待つ、Apple Developer Support に問い合わせる、Developer Forums に投稿する、Feedback Assistant に報告する、最小構成のアプリで二分探索する](https://cdn.prosamik.com/blogs/app-store-connect-build-stuck-processing/todo-order-20261211b.webp)

## 結論

1. **自分のアプリが原因かもしれないと考えます。** 最後に処理が通ったビルドから何が変わったかを見ます。新しいリソース、新しいパッケージ、新しい署名スクリプトなどです。バンドルが原因なら Apple には教えようがないので、自分で見つけるしかありません。
2. **24 時間待ちます。** 処理はふつう数分、ときどき数時間です。Apple の [Upload builds](https://developer.apple.com/help/app-store-connect/manage-builds/upload-builds) のページには、ビルドは処理が終わってから App Store Connect に表示され、終わるとメールが届くと書かれています。丸 1 日たってもメールが来なければ、何かがおかしいです。
3. **Apple Developer Support に問い合わせます。** [Contact Us ページ](https://developer.apple.com/contact/)で Distribution、TestFlight の順に選びます。テンプレートは下にあります。
4. **Apple Developer Forums に投稿します。** 同じ問題を抱えた人が見つけられるようにするためです。
5. **App Store Connect について Feedback Assistant で報告します。**
6. **自分で二分探索します。** 同じバンドル ID と署名で、1 画面だけの最小構成アプリをアップロードします。処理が通ったら、本物のアプリの半分を戻してアップロードし、どこかのビルドが止まるまで繰り返します。

私の場合は、`.app` の直下にある `payload` という名前のフォルダ参照でした。`.ipa` にはもともと、アプリを入れる `Payload/` フォルダがトップレベルにあります。その後 Apple も、アプリの実行ファイルと同じ階層に `payload` という名前のフォルダ(大文字・小文字は問わない)があると処理が失敗することを認めました。名前を変えて、参照箇所も更新してください。

## 検証環境

| 項目 | 内容 |
|---|---|
| アプリ | 1 つのアカウントにある iOS アプリ 2 つ:Viral Captions by Subclip と、現在は Studio App という名前の AI 動画編集アプリ |
| Xcode | 27.2。ビルドはターミナルから `xcodebuild` で実行 |
| プロジェクト | `project.yml` から XcodeGen で生成 |
| アップロード手段 | Xcode Organizer、`xcodebuild -exportArchive`、Transporter、`altool`(どれも同じ結果) |
| 確認方法 | API キー(`.p8`)を使った App Store Connect API |
| プレースホルダー | `<app-id>`、`<key-id>`、`<issuer-id>`、`<delivery-uuid>`、`<upload-id>`、`app.example.myapp` |

## 何が起きたか、日ごとに

2026 年 11 月 30 日から 12 月 1 日ごろ、2 つのアプリを共通のオフライン Web レンダラーの上に作り直しました(構成は [iOS アプリ内の Web レンダラーをオフラインで動かす方法](/blogs/offline-web-renderer-ios-app-wkwebview)にまとめています)。そのとき、リソースとして `.app` にコピーされるフォルダ参照が 2 つ増えました。

- `web`:ビルド済みのレンダラーです。約 47 MB、JS ファイルが約 2,000 個。
- `payload`:約 1.6 MB、35 ファイル。空のプロジェクト、キャプションのプリセット、GSAP、HyperFrames のランタイム、フォント用のスタイルシートとフォントファイルです。

Swift のコードからはこう参照していました。

```swift
let root = Bundle.main.url(forResource: "payload", withExtension: nil)
```

12 月 1 日以降、2 つのアプリのアップロードはすべて Processing のままになりました。ずっとです。

| 日付 | やったこと | 結果 |
|---|---|---|
| 12 月 1 日以降 | 両方のアプリで新しいビルドをアップロード。新しいバージョン、新しいビルド番号 | "UPLOAD SUCCEEDED"、`altool` の検証も通過、ビルドは Processing のまま |
| 12 月 2 日、4 日、6 日 | Distribution / TestFlight の問い合わせで Apple Developer Support と 3 往復のメール | 解決せず |
| 12 月 6 日 | フォーラムに投稿:"Builds stuck in Processing since Dec 1, 2026 on all apps (Xcode, Transporter and altool)" | 閲覧 25 件、返信 0 件 |
| 12 月 7 日 | Feedback Assistant:"All App Store Connect builds stuck in Processing for 6 days" | クローズ:"Unable to diagnose with current information" |
| 12 月 10 日 | 新しいバンドル ID と、新規の App Store Connect アプリレコード | やはり止まる |
| 12 月 11 日 | 最小構成のアプリで二分探索 | 一晩で発見 |

自分ではなく Apple 側の問題だと思わせる材料もありました。

- App Store Connect API では、アップロードは `buildUploads` に `PROCESSING` の状態で出ていて、ビルドは `/v1/builds` に一度も現れませんでした。
- 止まったアップロードを削除しようとすると `409 STATE_ERROR.INVALID_STATE` が返りました。
- 同じ Viral Captions アプリは、2026 年 7 月にはふつうに処理が通っていました。
- どのアップロード手段でも同じ結果だったので、Xcode のせいではありません。

どれも事実ですが、どれも「アプリのせいではない」という意味にはなりません。7 月のビルドには新しいフォルダがありませんでした。初日に追うべき手がかりはそこでした。

## Step 0:自分のアプリが原因かもしれないと考える

私が飛ばしたのがこのステップです。「全アプリ、全ツールで止まる」のを見て、App Store Connect が壊れていると決めつけました。違いました。2 つのアプリは同じ日に同じ変更を取り込んでいたので、両方とも壊れて当然です。

誰かに連絡する前に、次の質問に答えてください。

- 最後に処理が通ったビルドはいつアップロードしたか。それ以降、プロジェクトで何が変わったか。
- リソース、フォルダ参照、バンドル、フレームワーク、Swift パッケージ、App Extension を追加したか。
- 署名、Build Phase のスクリプト、エクスポートのオプションを変えたか。
- すべてのアプリで失敗するのか、その変更を共有しているアプリだけなのか。同じアカウントで正常なアプリが 1 つでもあれば、アカウント単位の問題は除外できます。

止まっているビルドに共通の変更があれば、次のステップのあいだも頭に置いておいてください。結局 Step 5 までいくかもしれませんが、どこを見ればいいかはわかります。

## Step 1:24 時間待つ

処理はふつう数分で終わります。私が直した日は、小さなビルドで 3 分から 15 分でした。Apple 側が遅い日もあるので、報告する前に丸 1 日は待ちましょう。Apple の [Upload builds](https://developer.apple.com/help/app-store-connect/manage-builds/upload-builds) のページは時間を約束していません。ビルドは処理が終わってから App Store Connect に表示され、処理が完了するとメールが届く、とあるだけです。1 日たってもメールもビルドも来なければ、待つのはやめましょう。

待っているあいだに、アップロードが本当に届いているかを確認します。最近の `altool` はアップロード後に delivery UUID を表示し、その状態も確認できます。

```bash
xcrun altool --upload-app -f App.ipa -t ios --apple-id <app-id> \
  --api-key <key-id> --api-issuer <issuer-id>

xcrun altool --build-status --delivery-id <delivery-uuid> \
  --api-key <key-id> --api-issuer <issuer-id>
```

ここでの `--apple-id` は、ログイン用のアカウントではなく、App Store Connect にあるアプリの数字の Apple ID です。API キーは `~/.appstoreconnect/private_keys/AuthKey_<key-id>.p8` に置けば、`altool` が見つけてくれます。

## Step 2:Apple Developer Support に問い合わせる

Apple の [Contact Us ページ](https://developer.apple.com/contact/)を開き(開発者用の Apple ID でサインインします)、**Distribution**、**TestFlight** の順に選んで、メールを選択します。最初の返信で役に立つ答えがもらえるよう、情報は最初に全部渡しましょう。Apple Support とのやり取りは英語なので、テンプレートも英語のままにしています。実際に送った内容に近いもので、値はプレースホルダーです。

```text
Subject: Builds stuck in Processing since <date> (<app name>, Apple ID <app-id>)

Hello,

Since <date>, every build I upload for <app name> (Apple ID <app-id>, bundle ID
<bundle-id>) stays in Processing in App Store Connect. The oldest has been there
<n> days.

- Upload succeeds every time ("UPLOAD SUCCEEDED"), with Xcode, Transporter and altool.
- No error, no warning and no email from App Store Connect.
- The App Store Connect API shows the buildUploads in state PROCESSING. The build
  never appears under /v1/builds.
- Deleting a stuck upload returns 409 STATE_ERROR.INVALID_STATE.
- Last build that processed normally: <version> (<build>) on <date>.
- What changed since then: <your list>.

Stuck uploads (version, build number, upload time, delivery UUID):
- <version> (<build>), <time>, <delivery-uuid>
- <version> (<build>), <time>, <delivery-uuid>

Could you check why processing doesn't finish, and whether anything in the
binary is blocking it?

Thanks,
<name>
<team ID>
```

![TestFlight のビルドが Processing で止まった件の Apple Developer Support のケース。2026 年 12 月 2 日、4 日、6 日に 3 回メールが届いたが解決していない](https://cdn.prosamik.com/blogs/app-store-connect-build-stuck-processing/support-case-20261211.webp)

メールは 3 往復、解決はなし。あまり責める気にはなれません。外から見れば、私のアップロードは問題なく見えていたからです。

## Step 3:Developer Forums に投稿する

[Apple Developer Forums](https://developer.apple.com/forums/) の [App Store Distribution & Marketing、App Store Connect](https://developer.apple.com/forums/topics/app-store-distribution-and-marketing/app-store-distribution-and-marketing-app-store-connect) に投稿します。何が起きているか、何を試したか、API に何が表示されているかを書きます。フォーラムは公開されているので、検索に載せたくないアプリ ID は書かないようにしましょう。

![2026 年 12 月 1 日から App Store Connect のビルドが Processing で止まっている件の Apple Developer Forums の投稿。閲覧 25 件、返信なし](https://cdn.prosamik.com/blogs/app-store-connect-build-stuck-processing/forum-post-20261211.webp)

閲覧 25 件、返信 0 件。それでもやる価値はあります。あのときこの記事があれば、次の人はそれを見つけられたはずです。

## Step 4:Feedback Assistant で報告する

[Feedback Assistant](https://feedbackassistant.apple.com/) を開き(Apple の[バグ報告ページ](https://developer.apple.com/bug-reporting/)に説明があります)、**App Store Connect** と **Incorrect/Unexpected Behavior** を選びます。アプリ名、Apple ID、止まっているビルド番号、delivery UUID を添えましょう。

![App Store Connect のビルドが Processing で止まった件の Feedback Assistant の報告。Apple により "Unable to diagnose with current information" としてクローズされた](https://cdn.prosamik.com/blogs/app-store-connect-build-stuck-processing/feedback-report-20261211.webp)

"Recent Similar Reports: None" は正直な答えでした。同じバグを抱えている人がいなかったのは、バグが私のアプリの中にあったからです。

## 寄り道:新しいバンドル ID

10 日目に、新しいバンドル ID と新しい App Store Connect のアプリレコードを作って、同じアプリをアップロードしました。止まりました。

このテストでわかるのは 1 つだけです。問題が古いアプリレコードに結びついていない、ということ。問題がバイナリの中にあるなら、新しいバンドル ID は同じバイナリを別の場所に運ぶだけです。レコード自体を疑う理由がない限り、これは飛ばしてかまいません。

## Step 5:自分でデバッグする

12 月 11 日、原因を見つけたのはこのステップでした。次もこの順番でやります。

### アップロードが本当に届いているか確認する

まずアップロードを疑いから外します。App Store Connect API では、アップロードごとのファイル一覧が見られます。

```text
GET /v1/apps/{app-id}/buildUploads                 # state: PROCESSING or COMPLETE
GET /v1/buildUploads/{upload-id}/buildUploadFiles  # assetDeliveryState per file
GET /v1/builds?filter[app]={app-id}                # the build only appears after processing
```

止まったアップロードのファイル(`.ipa`、`DTAppAnalyzerExtractorOutput` の zip、アセット説明の XML)はどれも `assetDeliveryState` が `COMPLETE` で、正常なアプリと同じファイル構成でした。つまりファイルは Apple に届いています。止まっていたのはその後、処理の中でした。

これを定期的に確認する小さな Python スクリプトです。`pip install pyjwt cryptography` が必要です。

```python
import time, jwt, requests

KEY_ID, ISSUER, APP_ID = "<key-id>", "<issuer-id>", "<app-id>"
KEY = open("<path-to>/AuthKey_<key-id>.p8").read()

def token():
    now = int(time.time())
    return jwt.encode({"iss": ISSUER, "iat": now, "exp": now + 1200, "aud": "appstoreconnect-v1"},
                      KEY, algorithm="ES256", headers={"kid": KEY_ID})

def get(path):
    r = requests.get("https://api.appstoreconnect.apple.com" + path,
                     headers={"Authorization": f"Bearer {token()}"})
    r.raise_for_status()
    return r.json()

while True:
    for u in get(f"/v1/apps/{APP_ID}/buildUploads?limit=5")["data"]:
        a = u["attributes"]
        print(a.get("cfBundleShortVersionString"), a.get("cfBundleVersion"), a.get("state"))
    time.sleep(60)
```

処理が終わったビルドは `COMPLETE` になり、`/v1/builds` に `processingState` `VALID` で現れます。API、キー、トークンの詳細は [App Store Connect API で自動化する方法](/blogs/launch-ios-app-app-store-connect-api-agent)にまとめています。

### 正常なアプリを対照群にする

同じアカウントにある、Swift パッケージもこれらのフォルダもない別のアプリは、同じ日に約 4 分で処理が通りました。これでアカウント、契約、証明書、Apple 側の障害をまとめて除外できます。アプリが 1 つしかない場合は、下の最小構成アプリが同じ役目を果たします。

### 直したけれど原因ではなかったもの

**Swift パッケージのバンドルの署名。** App Store 向けのビルドの中で、4 つの Swift パッケージ(RevenueCat、PostHog、ZIPFoundation、PLCrashReporter)のリソースバンドルが **Apple Development** 証明書で署名されているのを見つけました。ビルド後のスクリプトがアーカイブ時に開発用の ID で署名していて、エクスポートの段階でも署名し直されていなかったのです。Release は最初から Apple Distribution で署名するように変えました。

```yaml
    settings:
      configs:
        Release:
          CODE_SIGN_STYLE: Manual
          CODE_SIGN_IDENTITY: Apple Distribution
          PROVISIONING_PROFILE_SPECIFIER: <profile-name>
```

直す価値はありました。でもビルドは止まったままです。スクリプトを丸ごと外すと、アップロードが `ITMS-90035` の "Code object is not signed at all" ですぐ失敗しました。つまりこれらのバンドルには署名が必要で、正しい ID で署名すればいいだけです。

**1 つずつ外していく。** PostHog を外す:止まる。`web` フォルダを外す:止まる。`payload` から商用フォントを 4 つ外す:止まる。テストのたびにアップロードと待ち時間がかかるので、1 つずつ当てずっぽうに試すのは遅すぎます。ちゃんとした方法に切り替えました。

### 最小構成のアプリで二分探索する

やり方はこうです。**同じバンドル ID、同じ署名**で、1 画面だけの小さな SwiftUI アプリを作ってアップロードします。処理が通れば、アカウントとアプリレコードは問題ありません。次に本物のアプリの半分を戻してアップロードし、どちらの半分で止まるかを見ます。これを繰り返して分けていきます。

XcodeGen なら最小構成のアプリは数行です。`sources` のフォルダを入れ替えて再生成します。

```yaml
name: MinimalProbe
options:
  bundleIdPrefix: app.example
  deploymentTarget:
    iOS: "18.0"
targets:
  MinimalProbe:
    type: application
    platform: iOS
    sources:
      - path: Sources                 # one ContentView with a Text
      - path: Resources/payload       # the folder under test
        type: folder
        buildPhase: resources
    info:
      path: Info.plist
      properties:
        CFBundleDisplayName: Probe
        UILaunchScreen: {}
        ITSAppUsesNonExemptEncryption: false
    settings:
      base:
        PRODUCT_BUNDLE_IDENTIFIER: app.example.myapp   # the real app's bundle ID
        DEVELOPMENT_TEAM: <team-id>
        CURRENT_PROJECT_VERSION: "1000"                 # a new, higher build number each upload
        MARKETING_VERSION: "1.0"
```

XcodeGen を使ったことがなければ、[AI コーディングエージェントで XcodeGen を使う方法](/blogs/xcodegen-ai-coding-agent-project-yml)で `project.yml`、フォルダ参照、ターミナルからの署名を解説しています。

その晩のテストビルドを全部並べるとこうなります。

| テストビルド | 結果 |
|---|---|
| 最小構成、1 画面 | 通過(その晩は約 15 分。その日は 3 分から 15 分のばらつき) |
| 最小構成、Sign in with Apple なし | 通過 |
| 最小構成 + Swift パッケージ全部 + 署名スクリプト | 通過(約 7 分) |
| 最小構成 + Info.plist のキー、プライバシーマニフェスト、アセットカタログ | 通過(約 11 分) |
| 最小構成 + 本物のリソース全部(web、payload、plist、assets) | **止まる** |
| 最小構成 + `web` フォルダだけ | 通過 |
| 最小構成 + `payload` フォルダだけ | **止まる** |
| 最小構成 + payload のフォントだけ | **止まる** |
| 最小構成 + フォント以外の payload | **止まる** |
| 最小構成 + payload の中身全部、フォルダ名を `bundle-data` に変更 | 約 4 分で通過 |
| 最小構成 + テキストファイル 1 つだけの `payload` フォルダ | **止まる** |

Viral Captions のアプリでも最小構成のビルドをアップロードしました。約 3 分で通ったので、こちらのアプリレコードも正常でした。

![TestFlight のテストビルドの二分探索ツリー。パッケージ、Info.plist、web フォルダは通過し、payload という名前のフォルダを含むビルドはすべて Processing のまま止まった](https://cdn.prosamik.com/blogs/app-store-connect-build-stuck-processing/bisect-tree-20261211.webp)

面白いのは "payload" を 2 つに分けた行です。フォントだけでも止まり、フォント以外でも止まりました。どちらの半分も失敗するときは、中身ではなく、両方に共通するものが原因であることが多いです。今回は共通していたのはフォルダ名でした。最後の 2 つのテストで、両側から裏が取れました。同じ 35 ファイルでも別の名前なら通り、テキストファイル 1 つでも `payload` という名前なら止まります。

## なぜ payload という名前のフォルダなのか

`.ipa` の正体は zip です。中にはトップレベルに `Payload/` というフォルダがあり、そこに `.app` が入っています。私のフォルダ参照は、同じ名前(小文字)のフォルダをもう 1 つ、アプリの直下に置いていました。

```text
App.ipa
  Payload/
    App.app/
      payload/        <- mine
      web/
      ...
```

![.ipa の中は Payload/App.app なので、アプリ内に payload という名前のフォルダがあると Processing で止まり、同じファイルでも bundle-data という名前なら数分で処理が通る](https://cdn.prosamik.com/blogs/app-store-connect-build-stuck-processing/ipa-payload-clash-20261211.webp)

最初は二分探索から導いた私の推測にすぎませんでした。今は Apple が認めています。

### Apple の回答

修正から数日後、止まっていたビルドの件で Apple の App Store チームからメールが届きました。技術的な部分をそのまま引用します。

> Each app bundle contains a folder of web assets named "payload" next to the executable. Our processing fails on a folder with that name in any capitalization, because it mistakes the folder for an archive layout.
>
> Please rename the folder in both apps, e.g. to web-assets. You also need to update anything in the app that refers to the old name. You can then upload new builds.

実際のところ、これは次のことを意味します。

- **問題は中身ではなく名前です。** 二分探索の結果と一致します。`payload` という名前のフォルダに入れたテキストファイル 1 つは止まり、別の名前にした 35 ファイルはすべて通りました。
- **大文字・小文字は関係ありません。** 実行ファイルと同じ階層にある `payload`、`Payload`、`PAYLOAD` はどれも原因になります。大文字・小文字を変えるだけでは直りません。
- **失敗するのは Apple のパイプラインの中です。** ビルドは Processing のまま止まり、アップロードツールは成功と表示し、エラーのメールも届きません。だから私の側では何も問題が見えなかったのです。
- **名前を変えれば、それで修正は完了です。** ほかの名前なら何でもかまいません。フォルダを名前で探しているコードも更新しましょう。

## 直し方

フォルダの名前を変えて、参照箇所を更新します。`project.yml` はこうです。

```yaml
    sources:
      - path: Resources/bundle-data     # was Resources/payload
        type: folder
        buildPhase: resources
```

Swift はこうです。

```swift
let root = Bundle.main.url(forResource: "bundle-data", withExtension: nil)
let presets = Bundle.main.url(forResource: "bundle-data/caption-presets", withExtension: "json")
```

あとは `xcodegen generate`、アーカイブ、エクスポート、アップロードをいつもどおり行います。名前を変えて本物のアプリを 2 つともビルドし直し、アップロードしました。全パッケージ、Web レンダラー、全フォントが入ったフル版の動画編集アプリが、10 日間何も起きなかったあとで、アップロードから約 2 分で有効な TestFlight ビルドになりました。

アップロード前にビルドを確認するなら、アプリの直下にあるものを一覧にします。

```bash
unzip -l App.ipa | awk '{print $4}' | grep -E '^Payload/[^/]+\.app/[^/]+/?$' | sort -u
```

`Payload/App.app/payload/`(またはパッケージ用のフォルダに見える名前)があれば、名前を変えましょう。

## 処理が止まるほかの原因

私の原因は珍しいものでした。以下はよく報告されている原因なので、こちらも確認してください。必ずこれが原因というより、見ておくべき場所として扱ってください。

- **未承認の契約。** App Store Connect の「ビジネス」を開き、新しい有料アプリ契約やプログラム契約があれば同意します。Account Holder が行う必要があります。
- **ビルド番号の使い回し**、または同じバージョンですでにアップロードした番号より小さい。
- **輸出コンプライアンスの未設定。** Info.plist に `ITSAppUsesNonExemptEncryption` を設定します。設定しないと App Store Connect で回答待ちになります(この場合は Processing ではなく "Missing Compliance" と表示されます)。
- **ネストしたコードの署名 ID の誤り。** フレームワーク、Extension、パッケージのバンドルが開発用で署名されているケースです。
- **バンドル内の変わったもの。** シンボリックリンク、極端に多いファイル数、珍しい文字を含むファイル名、私のようにパッケージ用の名前とぶつかるフォルダ名など。
- **App Extension や Apple Watch アプリ**のバンドル ID やバージョンがメインのアプリと合っていない。
- **Apple 側の障害。** Apple のシステム状況ページで App Store Connect と TestFlight を確認します。
- **何も問題がない。** 混んでいる日もあります。24 時間待つのはそのためです。

## おまけの教訓:TestFlight が開発版を上書きする

二分探索中の驚きが 1 つありました。テストビルドの一部が TestFlight 経由で手元の iPhone にインストールされ、Xcode から入れていた開発版を置き換えてしまったのです。同じバンドル ID なら、ビルド番号が大きい TestFlight のビルドがローカルのインストールに勝ちます。本物のバンドル ID でテスト用のビルドを流すなら、ローカルの開発ビルドのビルド番号を最新のテストビルド以上にするか、そのアプリの TestFlight の自動アップデートをオフにしてください。テスターの設定は [TestFlight の使い方](/blogs/how-to-use-testflight-for-ios-app-testing)で紹介しています。

## 最初にハマったところ

| やったこと | 役に立たなかった理由 |
|---|---|
| 2 つのアプリが失敗したので App Store Connect が壊れていると決めつけた | 2 つのアプリが同じ新しいフォルダを共有していた |
| Support、フォーラム、Feedback Assistant の返事を待った | 外から見るとアップロードは正常で、同じバグの人もいなかった |
| 新しいバンドル ID とアプリレコードを作った | 問題はバイナリの中にあり、一緒についてきた |
| 1 つずつ外した(PostHog、web フォルダ、フォント) | 遅いうえに、名前は毎回同じままだった |
| パッケージの署名スクリプトを外した | `ITMS-90035` でアップロードが失敗。これらのバンドルには署名が必要 |

## トラブルシューティング

| 症状 | 考えられる原因 | 対処 |
|---|---|---|
| "UPLOAD SUCCEEDED" なのに何時間たっても TestFlight にビルドがない | まだ処理中か、止まっている | `buildUploads` の状態を確認し、丸 1 日待つ |
| `buildUploads` が `PROCESSING` のまま、ファイルは `COMPLETE` | 届いているが処理が止まっている | 同じバンドル ID の最小構成アプリで二分探索する |
| 削除すると `409 STATE_ERROR.INVALID_STATE` が返る | 処理中のアップロードは取り消せない | そのままにして、新しいビルド番号でアップロードする |
| アカウントの全アプリが止まる | 契約、障害、または全アプリ共通の変更 | ビジネス、システム状況、変更点の順に確認する |
| 最近変更したアプリだけが止まる | バイナリの中の何か | その変更を二分探索する |
| `ITMS-90035` "Code object is not signed at all" | ネストしたバンドルが未署名 | 署名する。App Store 向けは Apple Distribution で |
| 新しいバンドル ID でも止まる | 問題がバイナリと一緒に移動している | レコードを変えるのはやめて二分探索を始める |
| TestFlight のビルドが開発版を置き換えた | TestFlight のビルド番号のほうが大きい | ローカルのビルド番号を上げる |

## セキュリティ

- **`.p8` キーはリポジトリにもチャットにも入れない。** スクリプトにはパスを渡し、`.gitignore` に `*.p8` を入れます。
- **投稿する前に ID をぼかす。** ケース ID、Feedback の番号、アプリ ID を公開する必要はありません。上のスクリーンショットでも私はぼかしています。
- **テスト用のビルドも本物のビルド。** 本物のバンドル ID でアップロードした最小構成アプリは TestFlight に追加できてしまいます。テスターを追加せず、審査にも出さないでください。
- **開発用の ID で出荷しない。** App Store 向けビルドのネストしたバンドルがどの証明書で署名されているか、各 `.bundle` と `.framework` に `codesign -dvv` を実行して確認します。

## AI エージェントに任せるなら

二分探索は退屈で正確さが求められるので、エージェント向きの仕事です。

- 最小構成の `project.yml`、戻していくもののリスト、そしてルールを渡します。1 回のアップロードで変更は 1 つ、ビルド番号は毎回新しくする。
- `altool` と API キーのフラグでアップロードさせ、上のスクリプトで `buildUploads` を確認させます。
- ビルドのたびに、私のものと同じ形の結果表を更新させます。
- 2 つの半分がどちらも失敗したらすぐ止めて報告させます。共通するものを見るべきサインだからです。
- キーのパスは環境変数に入れて、キー自体が出力されないようにします。

## エージェントでテストする

```text
My App Store Connect builds are stuck in Processing. In this repo:
1) List what changed in the Xcode project, resources and signing since the git
   tag <last-good-tag>. 2) Archive and export the app, then list the top level of
   the .app inside the .ipa with unzip -l, and flag any folder whose name matches
   an .ipa packaging folder (Payload, payload, Symbols, SwiftSupport).
3) Run codesign -dvv on every .bundle and .framework inside the .app and report
   which certificate signed each one. 4) Don't upload anything. Report each step
   as OK or the exact problem.
```

## よくある質問

### App Store Connect の処理にはどれくらい時間がかかりますか?

ふつうは数分です。私の小さなテストビルドは、同じ日に 3 分から 15 分かかりました。Apple は上限を公開していません。[Upload builds](https://developer.apple.com/help/app-store-connect/manage-builds/upload-builds) のページには、処理が完了するとメールが届くとあるだけです。丸 1 日たってもメールが来なければ、止まっていると考えてください。

### アップロード成功と出たのに、TestFlight にビルドが出てこないのはなぜですか?

アップロードと処理は別のステップです。"Upload succeeded" は Apple がファイルを受け取ったという意味でしかありません。`GET /v1/apps/{id}/buildUploads` を確認し、状態が `PROCESSING` のままなら、ファイルは届いていて処理が終わっていません。ビルドが `/v1/builds` に現れるのは処理が終わってからです。

### Processing で止まったビルドは取り消しや削除ができますか?

私が調べた限りではできません。API で止まったアップロードを削除しようとすると `409 STATE_ERROR.INVALID_STATE` が返りました。代わりに、大きいビルド番号で新しいビルドをアップロードしてください。

### 新しいバンドル ID にすれば、Processing で止まったビルドは直りますか?

問題がアプリレコードにある場合だけです。問題がバイナリの中にあれば、新しいバンドル ID でも同じように止まります。私の場合も止まりました。

### フォルダ名だけで本当に App Store Connect の処理が止まるのですか?

はい。Apple も認めました。アプリの実行ファイルと同じ階層に `payload` という名前のフォルダ(大文字・小文字は問わない)があると、Apple の処理がアーカイブの構造と取り違えるため、処理が失敗します。私の場合は、中身がテキストファイル 1 つでもすべてのビルドが止まり、同じファイルを `bundle-data` に入れると約 4 分で通りました。

### Apple Developer Support は原因を見つけてくれますか?

いずれは見つけてくれるかもしれません。ただ、あの 10 日間、Support は原因を特定できず、Feedback Assistant も診断できないとして報告をクローズしました。自分で直した数日後になって、Apple の App Store チームから正確な原因を伝えるメールが届きました。問い合わせはしつつ、並行して二分探索を始めましょう。自分で二分探索したほうが、回答より早いこともあります。

## 次のステップ

今まさにビルドが止まっているなら、Step 0 は 10 日目ではなく今日やってください。アップロードや状態確認をスクリプトにするなら [App Store Connect API で自動化する方法](/blogs/launch-ios-app-app-store-connect-api-agent)を、テスト用の最小構成アプリには [AI コーディングエージェントで XcodeGen を使う方法](/blogs/xcodegen-ai-coding-agent-project-yml)を、ビルドがまた流れるようになったら [TestFlight の使い方](/blogs/how-to-use-testflight-for-ios-app-testing)をどうぞ。今回の発端になったフォルダは、[Subclip](subclip:inline-asc-processing) の iPhone アプリを支えるオフラインレンダラーのものでした。
