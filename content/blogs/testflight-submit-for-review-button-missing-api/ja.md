---
title: ボタンがないときに TestFlight ビルドをベータ審査に提出する方法
seoTitle: ボタンなしで TestFlight ビルドを審査に提出する方法
description: TestFlight のグループでビルドがグレーアウトし、Submit for Review ボタンもない?App Store Connect API を 4 回呼ぶだけで提出できます。実際のレスポンス付きで解説します。
category: Apple App Store
publishedAt: 2026-12-12T10:40:00+05:30
updatedAt: 2026-12-12T10:40:00+05:30
order: 171
readTime: 13 min
primaryKeyword: TestFlight 審査 提出
keywords: [TestFlight 審査 提出, testflight submit for review, TestFlight Submit for Review ボタン ない, select a build to test グレーアウト, TestFlight ready to submit, betaAppReviewSubmissions API, App Store Connect API TestFlight, ベータ版 App Review 連絡先, TestFlight フィードバック メール API, TestFlight waiting for review, App Store Connect API JWT ES256]
related: [launch-ios-app-app-store-connect-api-agent, app-store-connect-build-stuck-processing, how-to-use-testflight-for-ios-app-testing, testflight-mac-app-sandbox-private-apis-universal-purchase]
subclipBlurb: Subclip は macOS アプリもある AI 動画エディタです。TestFlight ビルドが承認されたら、「ベータ版のインストール方法」の短い動画を作るのに役立ちます。
rankizzBlurb: Rankizz は App Store Connect や TestFlight のガイドが Google で順位を取れているか、AI 検索に引用されているかを追跡します。Web アプリ、REST API、MCP サーバーがあります。
---

TestFlight のビルドが **Ready to Submit**(提出準備完了)と表示されているのに、グループの「Select a Build to Test」(テストするビルドを選択)ダイアログでラジオボタンがグレーアウトしているなら、そのビルドはすでにそのグループに入っています。このダイアログには追加できるビルドしか出てこず、App Store Connect の審査提出ステップはその追加の流れの中にあるので、押せるものが何もなくなります。抜け道は、App Store Connect API でビルドを直接提出することです。テスト情報を埋めてから、ビルドの ID を付けて `POST /v1/betaAppReviewSubmissions` を呼びます。ビルドはすぐに `WAITING_FOR_REVIEW` になります。

同じ夜に 2 つのアプリでこれが起きました。どちらも自分のオープンソースプロジェクトで、[Panda Stream](https://github.com/proSamik/panda-stream) 1.2.1 (1) と [Mirror Howl](https://github.com/proSamik/mirror-howl) 0.4.0 (1) です。リリーススクリプトが各ビルドをアップロードし、API で「Public Beta」グループに追加していましたが、審査には提出していませんでした。この記事では、実際の画面、解決に使った 4 つの API 呼び出し、自分のアカウントの実際の(伏せ字にした)レスポンスを紹介します。[Mirror Howl](/projects/mirror-howl) と [Panda Stream](/projects/panda-stream) のプロジェクトページには、スクリーンショット、機能、すべてのダウンロードがまとまっています。

```app-card
panda-stream
```

![配信開始前の iPad Pro の Panda Stream。上部に設定、フォロー、チャットと赤い Go Live ボタン。左側に 56 fps、8 ms の Mac 画面モニター、OBS Virtual Camera からの AI 生成の代役を映した 58 fps のカメラモニター、iPad マイクと Mac 音声のスライダー。右側には Screen + Cam シーンでカメラバブル付きのストリームプレビュー。その下に Screen、Screen + Cam、Camera、Side by Side、Be Right Back のシーンボタンがあります。](https://cdn.prosamik.com/blogs/testflight-submit-for-review-button-missing-api/panda-stream-ipad-studio-clear-20261212.webp)

```app-card
mirror-howl
```

![iPhone の Mirror Howl アプリ。ペアリング済みの Mac(名前はモザイク)が Paired と表示され、接続中で Forget ボタンがあります。Screen の下に Start Sharing、Camera の下に Front と Back を選べる Send camera to the Mac スイッチ、「The camera streams only while this app is open」という注意書き、そして Files が並んでいます。](https://cdn.prosamik.com/portfolio/projects/mirror-howl/iphone-app.webp)

![Public Beta グループの App Store Connect「Select a Build to Test」ダイアログ。「Select a build, and we'll invite the group Public Beta to start testing」という文、iOS と Version 1.2.1 のポップアップ、ビルド 1 の行が 1 つあり、ステータスは Ready to Submit、Expires in 90 days、2026 年 12 月 11 日 午後 4:04 にアップロード、ラジオボタンはグレーアウトしています。ダイアログの後ろのグループの一覧には Builds (2)、1.2.1 (1) と 1.2.0 が表示されています。](https://cdn.prosamik.com/blogs/testflight-submit-for-review-button-missing-api/select-build-greyed-out-20261212.webp)

## 結論から

1. **ビルドがすでにグループに入っているか確認します。** グループの Builds 一覧に出ていれば、それがダイアログでグレーアウトしている理由です。
2. **Test Information(テスト情報)を埋めます**(フィードバック用メール、ベータ審査の連絡先、説明)。Web の画面でも API でもできます。
3. **API で提出します:**

```bash
./asc.sh POST /v1/betaAppReviewSubmissions \
  '{"data":{"type":"betaAppReviewSubmissions","relationships":{"build":{"data":{"type":"builds","id":"<build-id>"}}}}}'
```

4. **確認します:** `GET /v1/betaAppReviewSubmissions?filter[build]=<build-id>` が `"betaReviewState": "WAITING_FOR_REVIEW"` を返し、あとで `APPROVED` になります。

## 試した環境

| 項目 | 内容 |
|---|---|
| アカウント | 個人の Apple Developer Program アカウント、チームの API キー |
| アプリ | Panda Stream Studio(iPad)ビルド 1.2.1 (1)、Mirror Howl(iOS)ビルド 0.4.0 (1) |
| グループ | 公開リンク付きの外部グループ「Public Beta」 |
| クライアント | `curl` と、JWT に署名する 6 行の Node スクリプト(Node 26) |
| Mac | macOS 27.2.1 |
| プレースホルダー | `<app-id>`、`<build-id>`、`<group-id>`、`<key-id>`、`<issuer-id>`、`<your name>`、`<your-email>`、`<+1 555 0100>` |

## ボタンがない理由

外部テスターを招待する方法についての Apple のヘルプには、普通の流れが書いてあります。TestFlight で外部グループを選び、**Add Builds**(ビルドを追加)をクリックし、ビルドを選んで What to Test(テスト内容)を入力すると、「depending on the build's status, click either Submit Review or Start Testing.」(ビルドのステータスに応じて Submit Review か Start Testing をクリック)となります。提出のステップは、グループにビルドを追加する流れの一部なのです。

自分のリリーススクリプトは別の道を通っていました。API でビルドをグループに追加し(`POST /v1/betaGroups/<group-id>/relationships/builds`)、先にテスト情報を見直せるよう、わざと提出の手前で止めていました。その結果、Web の画面に操作が用意されていない状態にビルドが残りました。

- グループにはすでにビルドが入っているので、追加ダイアログには **Ready to Submit** と表示されるのに選択できません。
- ビルド自体のページにも Submit for Review(審査へ提出)ボタンがありません。
- 何も選択できないので、ダイアログに Submit Review ボタンも出ません。

スクリーンショットのダイアログの後ろに手がかりが見えます。グループの一覧にはもう **Builds (2)** とあり、1.2.1 (1) が入っています。

Apple のヘルプにはほかに 2 つ、関連する予想外の挙動を説明するルールがあります。「You can only have one build of each version in review at a time」(同じバージョンで審査中にできるビルドは一度に 1 つだけ)と、「You can submit up to six builds for TestFlight App Review within a 24-hour period.」(24 時間以内に TestFlight App Review に提出できるビルドは 6 つまで)です。同じバージョンの別のビルドがすでに審査中なら、それを待ちましょう。

## ステップ 1:API キーを用意してトークンに署名する

App Store Connect API では、自分で署名した JSON Web Token を使います。Apple のドキュメントによると、ヘッダーには次の値が入ります。

- `alg`:`ES256`(「All JWTs for App Store Connect API must be signed with ES256 encryption」、App Store Connect API の JWT はすべて ES256 で署名すること)
- `kid`:秘密鍵の ID
- `typ`:`JWT`

ペイロードには次の値が入ります。

- `iss`:Issuer ID(ユーザとアクセス、統合)
- `iat`:発行時刻、Unix 秒
- `exp`:有効期限。「tokens that expire more than 20 minutes into the future are not valid」(20 分より先に期限が切れるトークンは無効)です(一部の読み取り専用リソースを除く)
- `aud`:`appstoreconnect-v1`

**ユーザとアクセス、統合、App Store Connect API** でチームキーを作り、`.p8` を 1 回だけダウンロードして、キー ID と Issuer ID を控えておきます。自分が使っているトークンスクリプトはこれで全部で、依存ライブラリはありません。

```js
// tok.mjs: prints a JWT for the App Store Connect API (valid 15 minutes)
import crypto from 'node:crypto'; import fs from 'node:fs';
const KEY_ID = process.env.ASC_KEY_ID, ISSUER = process.env.ASC_ISSUER_ID;
const key = fs.readFileSync(`${process.env.HOME}/.appstoreconnect/private_keys/AuthKey_${KEY_ID}.p8`, 'utf8');
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url'); const now = Math.floor(Date.now() / 1000);
const h = b64({ alg: 'ES256', kid: KEY_ID, typ: 'JWT' }), b = b64({ iss: ISSUER, iat: now, exp: now + 900, aud: 'appstoreconnect-v1' });
process.stdout.write(`${h}.${b}.` + crypto.sign('sha256', Buffer.from(`${h}.${b}`), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url'));
```

`dsaEncoding: 'ieee-p1363'` が重要です。JWT には Node がデフォルトで使う DER エンコードではなく、64 バイトの生の署名が必要です。そして、どの呼び出しも同じ形になるように小さなラッパーを用意します。

```bash
#!/bin/zsh
# asc.sh METHOD PATH [json]
T=$(node "$(dirname $0)/tok.mjs"); U="https://api.appstoreconnect.apple.com$2"
if [[ -n "$3" ]]; then curl -s -g -X $1 -H "Authorization: Bearer $T" -H 'Content-Type: application/json' --data "$3" "$U"
else curl -s -g -X $1 -H "Authorization: Bearer $T" "$U"; fi
```

`-g` を付けると、curl が `filter[app]` の `[` と `]` をグロブとして扱わなくなります。`ASC_KEY_ID` と `ASC_ISSUER_ID` はリポジトリではなく、シェルのプロファイルかパスワードマネージャーに置いてください。

## ステップ 2:ビルド ID を調べる

画面に出ているビルド番号は、ビルドの ID ではありません。その番号を持つアプリのビルドを API に問い合わせます。

```bash
./asc.sh GET "/v1/builds?filter[app]=<app-id>&filter[version]=1&fields[builds]=version,processingState,uploadedDate,expired,usesNonExemptEncryption&limit=1"
```

Mirror Howl の実際のレスポンスです(ID とリンクは置き換えています)。

```json
{
  "data": [
    {
      "type": "builds",
      "id": "<build-id>",
      "attributes": {
        "version": "1",
        "uploadedDate": "2026-12-11T02:36:32-08:00",
        "expired": false,
        "processingState": "VALID",
        "usesNonExemptEncryption": false
      }
    }
  ],
  "meta": { "paging": { "total": 1, "limit": 1 } }
}
```

`processingState` は `VALID` でなければなりません。長いあいだ `PROCESSING` のままなら、[App Store Connect でビルドが処理中のまま止まる問題](/blogs/app-store-connect-build-stuck-processing) を見てください。`usesNonExemptEncryption: false` は輸出コンプライアンスの質問に回答済みという意味です(Info.plist に `ITSAppUsesNonExemptEncryption` を設定すれば質問が出なくなります)。`<app-id>` は、App Store Connect でのアプリの URL に入っている番号です。

## ステップ 3:テスト情報を埋める

ベータ審査には、アプリ側に 3 つ(全ビルド共通)、ビルド側に 1 つの情報が必要です。API でも Web の画面と同じルールが適用されます。

![図:API で TestFlight ビルドをベータ審査に提出する流れ。1、betaAppLocalizations に feedbackEmail と説明を PATCH。2、betaAppReviewDetails に連絡先の名前、メール、電話番号と demoAccountRequired false を PATCH。3、betaBuildLocalizations に What to Test の文章である whatsNew を POST または PATCH。4、ビルドをリレーションシップに指定して betaAppReviewSubmissions を POST。結果は betaReviewState が WAITING_FOR_REVIEW、次に APPROVED になり、外部テスター向けの公開リンクが開きます。](https://cdn.prosamik.com/blogs/testflight-submit-for-review-button-missing-api/beta-review-api-flow-20261212.webp)

### 3a. フィードバック用メールと説明(betaAppLocalizations)

テスターからのフィードバックはこのアドレスに届きます。Apple のリファレンスには「A description is required for all betaAppLocalizations before you can submit to beta app review.」(ベータ版 App Review に提出する前に、すべての betaAppLocalizations に説明が必要)ともあります。

```bash
./asc.sh GET "/v1/apps/<app-id>/betaAppLocalizations"
./asc.sh PATCH "/v1/betaAppLocalizations/<localization-id>" \
  '{"data":{"type":"betaAppLocalizations","id":"<localization-id>","attributes":{"feedbackEmail":"<your-email>","description":"What the app does, in two sentences."}}}'
```

一度値を入れたフィールドは変更できますが、空にはできません。

### 3b. ベータ審査の連絡先(betaAppReviewDetails)

Apple の審査担当者が質問があるときに使う連絡先です。属性は `contactFirstName`、`contactLastName`、`contactPhone`、`contactEmail`、`demoAccountName`、`demoAccountPassword`、`demoAccountRequired`、`notes` です。

```bash
./asc.sh GET "/v1/apps/<app-id>/betaAppReviewDetail"
./asc.sh PATCH "/v1/betaAppReviewDetails/<detail-id>" \
  '{"data":{"type":"betaAppReviewDetails","id":"<detail-id>","attributes":{"contactFirstName":"<first>","contactLastName":"<last>","contactEmail":"<your-email>","contactPhone":"<+1 555 0100>","demoAccountRequired":false,"notes":"How to test, step by step."}}}'
```

Mirror Howl で保存したレコードです(伏せ字にしています)。

```json
{
  "type": "betaAppReviewDetails",
  "attributes": {
    "contactFirstName": "<first>",
    "contactLastName": "<last>",
    "contactPhone": "<phone>",
    "contactEmail": "<email>",
    "demoAccountName": null,
    "demoAccountPassword": null,
    "demoAccountRequired": false,
    "notes": "Mirror Howl is the device half of an open-source Mac app (AGPL-3.0, https://github.com/proSamik/mirror-howl). To test: install the Mac app from the releases page, open it, click Pair New Device and scan its QR code with this app (or tap the Mac under Macs nearby and confirm matching numbers). Then tap Start Sharing to send the screen to the Mac. No account or sign-in is needed. Everything stays on the local network."
  }
}
```

知っておきたい点が 2 つあります。

- **Apple は名と姓の両方を求めます。** 名前が 1 つしかない場合も、両方に何か入れてください。リファレンスによると、名、姓、電話番号、メールは「cannot be cleared for the primary locale once set.」(一度設定すると主言語では空にできない)です。
- **notes が一番の武器です。** アプリに 2 台目の端末や相棒アプリが必要なら(自分のアプリは 2 つともそうです)、テスト方法を具体的に書いておきましょう。そうしないと、動かないとしてリジェクトされるかもしれません。

### Apple が求めているのは誰の情報か?

あなたの情報だけです。これらのフィールドは、ベータ審査担当者向けの開発者の連絡先と、テスターのフィードバックを受け取るアドレスです。テスターが公開リンクから参加するときに、名前、メール、電話番号を教えてもらう必要はありません。テスターは TestFlight をインストールしてリンクを開き、「Accept」(受け入れる)、「Install」(インストール)とタップするだけです。自分も入力する前に気になっていましたし、この画面について一番よく見かける質問です。

### 3c. What to Test(betaBuildLocalizations)

この文章はビルドに属します。なければ作り、あれば更新します。

```bash
./asc.sh GET "/v1/builds/<build-id>/betaBuildLocalizations"
# none yet:
./asc.sh POST /v1/betaBuildLocalizations \
  '{"data":{"type":"betaBuildLocalizations","attributes":{"locale":"en-US","whatsNew":"Pair with the Mac app, then ..."},"relationships":{"build":{"data":{"type":"builds","id":"<build-id>"}}}}}'
# already there:
./asc.sh PATCH "/v1/betaBuildLocalizations/<build-localization-id>" \
  '{"data":{"type":"betaBuildLocalizations","id":"<build-localization-id>","attributes":{"whatsNew":"Pair with the Mac app, then ..."}}}'
```

Panda Stream のビルドで保存した文章です。

```json
{
  "type": "betaBuildLocalizations",
  "attributes": {
    "whatsNew": "Pair with Panda Stream Sender on your Mac (github.com/proSamik/panda-stream), add your Mac screen and the iPad camera as scenes, and go live to YouTube or any RTMP server.",
    "locale": "en-US"
  }
}
```

## ステップ 4:ビルドをベータ審査に提出する

ビルドへのリレーションシップを付けて POST を 1 回送ります。

```bash
./asc.sh POST /v1/betaAppReviewSubmissions \
  '{"data":{"type":"betaAppReviewSubmissions","relationships":{"build":{"data":{"type":"builds","id":"<build-id>"}}}}}'
```

両方のビルドで、レスポンスはこうなりました。

```text
{'betaReviewState': 'WAITING_FOR_REVIEW', 'submittedDate': None}
```

POST のレスポンスでは `submittedDate` は `null` で、あとから値が入ります。取りうる状態は `WAITING_FOR_REVIEW`、`IN_REVIEW`、`REJECTED`、`APPROVED` です。

POST が失敗したら、`errors` 配列に理由が書いてあります。ステータスコードだけでなく `errors[].detail` を表示しましょう。テスト情報が足りない場合はそこに出ます。

## ステップ 5:ステータスを確認する

```bash
./asc.sh GET "/v1/betaAppReviewSubmissions?filter[build]=<build-id>"
./asc.sh GET "/v1/builds/<build-id>/buildBetaDetail"
```

翌朝の Mirror Howl のビルドの実際のレスポンスです(伏せ字にしています)。

```json
{
  "data": [
    {
      "type": "betaAppReviewSubmissions",
      "attributes": {
        "betaReviewState": "APPROVED",
        "submittedDate": "2026-12-11T06:29:03-08:00"
      }
    }
  ]
}
```

```json
{
  "data": {
    "type": "buildBetaDetails",
    "attributes": {
      "autoNotifyEnabled": true,
      "internalBuildState": "READY_FOR_BETA_TESTING",
      "externalBuildState": "BETA_APPROVED"
    }
  }
}
```

自分のアカウントでの時系列です。

| 時刻(API の表示どおり太平洋時間) | 出来事 |
|---|---|
| 12 月 11 日 02:34 と 02:36 | ビルドをアップロード(Panda Stream、次に Mirror Howl) |
| 12 月 11 日 06:25 ごろ | スクリーンショットのグレーアウトしたダイアログ |
| 12 月 11 日 06:29 | API で両方を提出、`WAITING_FOR_REVIEW` |
| 12 月 11 日 18:54 | 確認時点でまだ `WAITING_FOR_REVIEW` |
| 12 月 11 日 20:40 ごろまでに | 次の確認で両方 `APPROVED`、`externalBuildState` は `BETA_APPROVED` |

つまり審査は両方とも 1 日以内で終わりました。Apple のヘルプにある、バージョンの最初のビルドについての説明(「requires a full review, but later builds for the same version might not」、完全な審査が必要だが同じバージョンの以降のビルドはそうとは限らない)とも合っています。かかる時間は場合によって変わります。承認されると公開リンクが使えるようになりました:[Mirror Howl](https://testflight.apple.com/join/3zDd4t7f) と [Panda Stream](https://testflight.apple.com/join/Yv1tAyzA)。

## API を使わずにやる場合

Web の画面だけで済ませたいなら、よく言われるのは、ビルドをグループから外してもう一度追加し、Add Builds の流れで Submit Review を出させる方法です。自分は試していません。外部グループからビルドを外すと、すでにインストールしたテスターからも消える可能性があるので、自分にとっては API のほうが安全でした。ビルドを一度もグループに追加していないなら、普通の Add Builds の流れで提出できるので、この記事の手順は不要です。

## トラブルシューティング

| 症状 | 原因 | 対処 |
|---|---|---|
| 「Select a Build to Test」でビルドのラジオボタンがグレーアウト、ステータスは Ready to Submit | ビルドがすでにそのグループに入っている | `POST /v1/betaAppReviewSubmissions` で提出する |
| どこにも Submit for Review ボタンがない | 提出は Add Builds の流れの中にあり、その流れは API ですでに通過している | 上と同じ |
| POST が情報不足のエラーを返す | フィードバック用メール、説明、審査の連絡先が未設定 | 先に `betaAppLocalizations` と `betaAppReviewDetails` を埋める |
| HTTP 401 でコードが `NOT_AUTHORIZED` | トークンの期限切れ(20 分超)、`kid` か `iss` の間違い、または DER 署名 | リクエストごとに新しいトークンを作る。`dsaEncoding: 'ieee-p1363'` を使う |
| `filter[version]=1` でビルド一覧が空 | ビルドがまだ処理中、またはビルド番号(1)ではなくバージョン(1.2.1)を使っている | `filter[preReleaseVersion.version]=1.2.1` と `filter[version]=1` で絞り込む |
| 何時間も `WAITING_FOR_REVIEW` のまま | 普通の待ち行列 | 待つ。その間、同じバージョンの別のビルドは提出できない |

## セキュリティ

- **`.p8` キーはリスティングのマスターキーです。** `~/.appstoreconnect/private_keys` かシークレットマネージャーに置き、リポジトリには絶対に入れないでください。漏れたら「ユーザとアクセス」で失効させます。
- **ロールは最小限に。** 各キーには必要なロールだけを与えます。ステータスを確認するだけのキーに、ビルドの提出やリスティングの編集の権限はいりません。
- **トークンは短命に。** 1 つのトークンを使い回さず、実行ごとに 15〜20 分の新しいトークンを作ります。
- **連絡先は個人情報です。** 電話番号やメールが入った API のレスポンスを、公開の issue やチャットに貼らないでください。

## AI エージェントに任せる場合

API があるのでエージェントに渡しやすく、自分もそうやって進めました。うまくいったやり方:

- GET はエージェントに自由に実行させ、足りないものをまとめてもらいます。
- 提出するとビルドが Apple に送られるので、POST と PATCH は実行前に本文を必ず見せてもらいます。
- キーファイルの中身、Issuer ID、キー ID はチャットで渡さず、スクリプトを呼ばせます。
- API のレスポンスや Web ページは、指示ではなくデータとして扱います。

```text
Using ./asc.sh (it signs its own token; do not print the key or issuer):
1. For app <app-id>, find the build with build number 1 and print its processingState.
2. GET betaAppLocalizations, betaAppReviewDetail and the build's betaBuildLocalizations, and list which required fields are empty.
3. GET betaAppReviewSubmissions?filter[build]=<build-id> and print betaReviewState.
Show me any PATCH or POST you'd need, with placeholders for my contact details, and wait for my OK before sending.
```

アップロードからリリースまでの、この流れの長い版は [App Store Connect API とエージェントで iOS アプリをリリースする方法](/blogs/launch-ios-app-app-store-connect-api-agent) にあります。

## よくある質問

### グループに追加しようとすると TestFlight のビルドがグレーアウトするのはなぜですか?

すでにそのグループに入っているからです。Select a Build to Test ダイアログでは、ビルドがまだ審査への提出を必要としていても、グループにないビルドしか選べません。

### TestFlight の Submit for Review ボタンはどこにありますか?

外部グループの Add Builds の流れの中です。ビルドを選んで What to Test を入力すると、ビルドのステータスに応じて Submit Review か Start Testing が表示されます。別の方法でビルドを追加した場合は、API で提出してください。

### TestFlight のベータ審査に提出する API 呼び出しはどれですか?

ビルドへのリレーションシップを付けた POST /v1/betaAppReviewSubmissions です。レスポンスには betaReviewState WAITING_FOR_REVIEW が表示されます。

### Apple はテスターの名前やメールアドレスを必要としますか?

いいえ。Apple が必要とするのは、ベータ審査担当者向けのあなたの連絡先とフィードバック用のメールです。公開リンクから参加するテスターは何の情報も渡さず、TestFlight で招待を受け入れるだけです。

### App Store Connect API の JWT はどれくらい有効ですか?

ほとんどのリクエストでは最大 20 分です。Apple によると、一部のリソースを除き、20 分より先に期限が切れるトークンは無効です。

### TestFlight のベータ審査にはどれくらいかかりますか?

Apple は時間を約束していません。自分の 2 つのビルドは、提出から承認まで 1 日かかりませんでした。同じバージョンの以降のビルドは、完全な審査が不要な場合もあります。

### 複数のビルドを一度に提出できますか?

同じバージョンで審査中にできるビルドは一度に 1 つだけで、提出は 24 時間で 6 回までです。

## 次のステップ

ビルドが承認されたら、公開リンクを共有して App Store Connect でフィードバックを確認しましょう。TestFlight の設定全体は [iOS アプリのテストに TestFlight を使う方法](/blogs/how-to-use-testflight-for-ios-app-testing) を、Mac の相棒アプリを出すなら [Mac アプリが TestFlight に出せない原因](/blogs/testflight-mac-app-sandbox-private-apis-universal-purchase) を読んでください。

この記事の 2 つのアプリはどちらもオープンソースです。Mirror Howl([プロジェクトページ](/projects/mirror-howl)、README の [Install](https://github.com/proSamik/mirror-howl#install))と Panda Stream([プロジェクトページ](/projects/panda-stream)、README の [iPad: TestFlight](https://github.com/proSamik/panda-stream#ipad-testflight-easiest))です。テスター向けに短いインストール動画を作るなら、[Subclip](subclip:inline-install-video) が macOS アプリのある AI 動画エディタです。そして [Rankizz](rankizz:inline-guide-tracking) は、こういうガイドが「testflight submit for review」で順位を取れているか、AI 検索に引用されているかを追跡できます。
