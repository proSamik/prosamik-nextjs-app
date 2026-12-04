---
title: APIでアプリを作れないときの App Store Connect 設定術(IAP・販売地域・ブラウザでの代替手順)
seoTitle: App Store Connect API で IAP と販売地域を設定する方法
description: App Store Connect API でアプリ内課金の作成・価格・販売地域を設定し、価格変更と削除まで実行。APIでは作れないアプリレコードはブラウザで作成します。
category: Apple App Store
publishedAt: 2026-12-01T02:10:08+05:30
updatedAt: 2026-12-01T06:10:45+05:30
order: 104
readTime: 15 min
primaryKeyword: app store connect アプリ内課金 api
keywords: [app store connect api アプリ作成 403, app store connect アプリ内課金 api, inAppPurchasePriceSchedules, inAppPurchaseAvailabilities, app store connect api 販売地域, app store connect 中国 除外, アプリ内課金 削除 app store connect, app store connect レビュー情報 api, AI エージェント app store connect]
related: [launch-ios-app-app-store-connect-api-agent, how-to-connect-revenuecat-to-app-store-connect, app-store-review-ai-app-checklist, ai-agent-api-wrapper-script-no-mcp]
subclipBlurb: Subclip の AI Video Editor では、App Store Connect API を使ってエージェントが作成し、価格設定と 174 の国と地域への販売設定まで行ったアプリ内課金でパスを販売しています。
rankizzBlurb: Rankizz は、App Store や API 関連の記事が Google で上位に出ているか、AI 検索に引用されているかを追跡できます。Web アプリ、REST API、MCP に対応しています。
---

この記事は、JWT、キー、読み取り専用スクリプトを扱った [How to Automate App Store Connect with the REST API](/blogs/launch-ios-app-app-store-connect-api-agent) の続編です。今回は同じ種類のスクリプトを使って、新しいアプリをリリースできる状態まで一気にセットアップします。バンドル ID の登録、174 の国と地域に価格を付けた 4 つのアプリ内課金の作成、ストア掲載情報の入力、翌日のパスの価格変更、未提出だった 1 つの削除まで進めます。そして、アプリ自体の作成を含めて、API が受け付けない部分もお見せします。

## 先に結論

1. `POST /v1/bundleIds` でバンドル ID を登録します。In-App Purchase の capability 付きで返ってきます。
2. アプリレコードはブラウザで作成します。`POST /v1/apps` は `403 FORBIDDEN_ERROR` を返します。メッセージは "The resource 'apps' does not allow 'CREATE'" です。
3. アプリ内課金は `POST /v2/inAppPurchases` で 1 つずつ作り、続けて en-US のローカライズを作成します。
4. 価格は `POST /v1/inAppPurchasePriceSchedules` を 1 回送るだけです。USA を基準の国と地域にして、希望価格に合う価格ポイントを指定すると、残りの国と地域は Apple が設定します。
5. 販売地域は `POST /v1/inAppPurchaseAvailabilities` で設定します。除外したい国と地域以外をすべて列挙します(私は中国本土を外しました)。
6. アプリ本体も `POST /v2/appAvailabilities` で同じように設定します。
7. 価格を変えるときは、新しい価格スケジュールを送ります。未提出のアプリ内課金を消すときは `DELETE /v2/inAppPurchases/{id}` です。

![図:左側は JWT クライアントで App Store Connect API から実行できたこと。IAP capability 付きのバンドル ID 登録、Sign in with Apple の有効化、名前と説明付きの IAP 作成、USA を基準にした価格スケジュール、中国を除く 174 の国と地域での IAP 販売設定とアプリの販売設定、年齢制限、カテゴリ、サブタイトル、プライバシー URL、コンテンツ権利、App Review 情報、3 つの IAP の価格変更と 4 つ目の追加、未提出 IAP の削除。右側はブラウザが必要だったこと。アプリレコードの作成(POST /v1/apps は 403)、In-App Purchase キー、Sign in with Apple のキーと Services ID、App Privacy の回答、任意の Labels and Markings URL。](https://cdn.prosamik.com/blogs/app-store-connect-api-iap-territories-browser-fallback/asc-api-vs-browser-20261201.webp)

## 前回の記事との違い

前回は意図的に読み取り専用にしました。今回は書き込みなので、より慎重さが必要です。

- **書き込みは長い JSON:API のボディになります。** 価格や販売地域は、`${p0}` のような仮 ID を使った `included` リソースで指定します。手で書くとミスしやすく、スクリプトなら簡単です。
- **そもそも作成できないリソースがあります。** アプリレコード、キー、App Privacy の回答です。
- **書き込みは何度実行しても安全であるべきです。** 同じスクリプトを、価格を変えて 1 日あけて 2 回実行しました。既存のものは更新し、なければ作成する必要があります。

## 検証した環境

| 項目 | 内容 |
|---|---|
| クライアント | `asc.mjs`。約 15 行で、ES256 の JWT に署名し、ステータスとボディを出力します |
| キー | 書き込み権限のあるチームの API キー。`.p8` はリポジトリの外に置きます |
| 実行環境 | Node(組み込みの `crypto` と `fetch`)。小さな `.mjs` スクリプトから呼び出します |
| ブラウザ | 普段使いのブラウザ。自動化を許可したうえで AppleScript で操作しました |
| エージェント | Claude Code。書き込みは実行前にすべて表示させました |
| プレースホルダー | `app.example.editor`、`<app-id>`、`<iap-id>`、`<key-id>`、`<issuer-id>` |

## ステップ 1:引数 2 つのクライアントを使う

クライアントは「メソッド、パス、任意の JSON ボディ」だけを受け取ります。だから、ターミナルでもスクリプトの中でも、呼び出しは 1 行で済みます。

```js
// node asc.mjs GET /v1/apps   |   node asc.mjs POST /v2/inAppPurchases '{"data":{...}}'
const [method, path, data] = process.argv.slice(2);
const res = await fetch(`https://api.appstoreconnect.apple.com${path}`, {
  method,
  headers: { authorization: `Bearer ${token()}`, 'content-type': 'application/json' },
  body: data,
});
console.log(res.status, await res.text());
```

`token()` は前回の記事の ES256 JWT です(キー ID、issuer ID、`aud: appstoreconnect-v1`、短い有効期限、`dsaEncoding: 'ieee-p1363'`)。キーのパスと各 ID は環境変数から読み込みます。スクリプトやチャットには書きません。

これを土台にしたスクリプトでは、ステータスが 300 以上ならエラーを投げるヘルパーで包んでいます。書き込みに失敗したら、黙って先へ進まずに止まります。

```js
const api = (m, p, b) => {
  const out = execFileSync('node', ['asc.mjs', m, p, ...(b ? [JSON.stringify(b)] : [])]).toString();
  const status = +out.slice(0, 3);
  if (status >= 300) throw new Error(`${m} ${p} ${out.slice(0, 600)}`);
  return out.slice(4).trim() ? JSON.parse(out.slice(4)) : {};
};
```

## ステップ 2:バンドル ID を登録して、壁にぶつかる

```bash
node asc.mjs POST /v1/bundleIds '{"data":{"type":"bundleIds","attributes":{"identifier":"app.example.editor","name":"My Editor","platform":"IOS"}}}'
```

`201` が返り、capability の一覧にはすでに `IN_APP_PURCHASE` が入っているはずです。Sign in with Apple など、ほかの capability も API で有効にできます。

次に、誰でも思いつくこの呼び出しをします。

```bash
node asc.mjs POST /v1/apps '{"data":{"type":"apps","attributes":{"name":"My Editor","primaryLocale":"en-US","sku":"app.example.editor","bundleId":"app.example.editor"}}}'
```

```text
403 {
  "errors" : [ {
    "status" : "403",
    "code" : "FORBIDDEN_ERROR",
    "title" : "The given operation is not allowed",
    "detail" : "The resource 'apps' does not allow 'CREATE'. Allowed operations are: GET_COLLECTION, GET_INSTANCE, UPDATE"
  } ]
}
```

これはキーの権限の問題ではありません。API はアプリの読み取りと更新はできますが、作成はできないのです。アプリレコードは App Store Connect の Web サイトで作る必要があります。

## ステップ 3:アプリレコードをブラウザで作る

**Apps、+、New App** をクリックして、プラットフォーム、名前、プライマリ言語、バンドル ID、SKU を入力します。作業はそれだけで、手作業なら 1 分で終わります。

私はこれをエージェントにブラウザ上でやらせてみましたが、1 分では終わりませんでした。

1. **送ったクリックがページに届きませんでした。** デスクトップ自動化ツールが送る疑似マウスイベントは、そのブラウザのウィンドウでは何も起きませんでした。
2. **AppleScript ならタブ内で JavaScript を実行できます。** ただ、最初の呼び出しは `AppleEvent timed out (-1712)` で固まりました。別のディスプレイに、macOS の「iTerm が [ブラウザ] を制御しようとしています」という確認が出ていたのです。**許可** を押すまで何も動きませんでした。
3. **翌日は App Store Connect のタブが前面にありませんでした。** 別の作業でブラウザを使っていたからです。エージェントはタブを一覧し、App Store Connect のタブを見つけて、私が見ているタブではなくそこで JavaScript を実行しました。
4. **React のフォームは、単純な値の代入を無視します。** `input.value` を設定してもフォームの状態は更新されません。エージェントはネイティブの value setter を使い、`input` イベントを発火しました。そのうえでスクリーンショットを撮り、フォームに値が入っているのを確かめてから **Create** を押しました。

```bash
osascript -e 'tell application "MyBrowser" to execute tab 2 of window 1 javascript "document.title"'
```

```js
function setValue(el, v) {
  const proto = el.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}
```

正直なおすすめは、大量にアプリを作るのでなければ、**New App** は自分でクリックして、残りを API に任せることです。ブラウザ経由でも動きますが、セットアップ全体でいちばん壊れやすい部分です。

## ステップ 4:アプリ内課金を作る

`GET /v1/apps?filter[bundleId]=app.example.editor` で取得したアプリ ID を使って、商品を 1 つずつ作ります。種類や構成は、既存アプリで承認済みのパス(消耗型いくつかと、非消耗型の Lifetime パス 1 つ)からコピーしました。各商品にはレビュー用メモも書き、審査担当者に商品の場所を伝えています。

```js
const iap = api('POST', '/v2/inAppPurchases', { data: {
  type: 'inAppPurchases',
  attributes: { name: '7-Day Pass', productId: 'app.example.editor.7daypass', inAppPurchaseType: 'CONSUMABLE',
                familySharable: false, reviewNote: 'Reviewer location: Settings, sign in, then Get a pass. One-time purchase, not a subscription.' },
  relationships: { app: { data: { type: 'apps', id: APP_ID } } },
} }).data;

api('POST', '/v1/inAppPurchaseLocalizations', { data: {
  type: 'inAppPurchaseLocalizations',
  attributes: { locale: 'en-US', name: '7-Day Pass', description: '120 AI credits for 7 days of AI editing' },
  relationships: { inAppPurchaseV2: { data: { type: 'inAppPurchases', id: iap.id } } },
} });
```

スクリプトは、まず既存の商品を調べ(`GET /v1/apps/{id}/inAppPurchasesV2`)、足りないものだけ作るようにします。これで、1 日後の 2 回目の実行も安全になりました。

## ステップ 5:価格スケジュール 1 つで価格を設定する

価格そのものは送りません。選ぶのは価格ポイントです。その商品の USA の価格ポイントをページ送りしながら `customerPrice` が一致するものを探し、USA を基準の国と地域にしてスケジュールを送ります。ほかの国と地域は、それをもとに Apple が埋めてくれます。

```js
let point = null, url = `/v2/inAppPurchases/${iap.id}/pricePoints?filter[territory]=USA&limit=200`;
while (url && !point) {
  const page = api('GET', url);
  point = page.data.find((p) => +p.attributes.customerPrice === 5.99);
  url = page.links?.next?.replace('https://api.appstoreconnect.apple.com', '');
}

api('POST', '/v1/inAppPurchasePriceSchedules', {
  data: { type: 'inAppPurchasePriceSchedules', relationships: {
    inAppPurchase: { data: { type: 'inAppPurchases', id: iap.id } },
    baseTerritory: { data: { type: 'territories', id: 'USA' } },
    manualPrices: { data: [{ type: 'inAppPurchasePrices', id: '${p0}' }] },
  } },
  included: [{ type: 'inAppPurchasePrices', id: '${p0}', attributes: { startDate: null },
               relationships: { inAppPurchasePricePoint: { data: { type: 'inAppPurchasePricePoints', id: point.id } } } }],
});
```

`${p0}` はそのままの文字列です。`included` の価格とスケジュールを結びつける仮 ID で、JavaScript ではテンプレートリテラルにならないようシングルクォートで囲んでいます。

一致する価格ポイントがなければ、そこで止めましょう。Apple が売るのは決まったティアの価格だけです。`9.0` はあっても、希望する金額がちょうどあるとは限りません。

## ステップ 6:商品ごと、アプリごとに販売地域を選ぶ

全部の国と地域を取得し、要らないものを外して、販売地域として送ります。私は中国本土(`CHN`)を除外しました。新規アプリには ICP 届出が必要で、AI アプリではさらに別の届出が求められるからです。理由は [AI アプリ向け App Review チェックリスト](/blogs/app-store-review-ai-app-checklist)にまとめています。

```js
const all = []; let next = '/v1/territories?limit=200';
while (next) { const p = api('GET', next); all.push(...p.data.map((t) => t.id)); next = p.links?.next?.replace('https://api.appstoreconnect.apple.com', ''); }
const territories = all.filter((t) => t !== 'CHN');   // 174 in my run

api('POST', '/v1/inAppPurchaseAvailabilities', { data: {
  type: 'inAppPurchaseAvailabilities', attributes: { availableInNewTerritories: true },
  relationships: { inAppPurchase: { data: { type: 'inAppPurchases', id: iap.id } },
                   availableTerritories: { data: territories.map((id) => ({ type: 'territories', id })) } },
} });
```

アプリ本体は `POST /v2/appAvailabilities` を使います。`included` に国と地域ごとの `territoryAvailabilities` を 1 件ずつ入れ、それぞれ `available: true` か `false` を指定します。スクリプトから `availability set ... 174 territories` と出力され、アプリの「価格および配信状況」ページに中国本土以外のすべての国と地域が並んでいれば成功です。

4 つのパスを作った最初の実行の出力です。

```text
created app.example.editor.daypass <iap-id>
 price 5.0
 availability 174
created app.example.editor.7daypass <iap-id>
 price 9.0
 availability 174
...
```

## ステップ 7:API で入力できるストア掲載情報を埋める

以下はどれも、アプリの `appInfos`、`appInfoLocalizations`、アプリ本体への普通の `PATCH` で通りました。

| 項目 | リソース | 補足 |
|---|---|---|
| カテゴリ | `appInfos` のリレーション `primaryCategory` | 例:`PHOTO_AND_VIDEO` |
| 年齢制限 | `ageRatingDeclarations` | 別のアプリの回答をコピーし、上書き設定を 13+ にしました |
| サブタイトルとプライバシーポリシー URL | `appInfoLocalizations` | サブタイトルは 30 文字まで |
| コンテンツ権利 | `apps` の属性 `contentRightsDeclaration` | `USES_THIRD_PARTY_CONTENT` |
| App Review のメモとサインイン情報 | `appStoreReviewDetails` | 同じリクエストに連絡先の名前とメールが必要(トラブルシューティング参照) |

RevenueCat が購入を検証するための In-App Purchase キーは別扱いで、この API ではキーを作成できません。App Store Connect で作成して 1 度だけダウンロードし、RevenueCat 自身の API で RevenueCat にアップロードしました。手順は [RevenueCat と App Store Connect の連携](/blogs/how-to-connect-revenuecat-to-app-store-connect)にまとめています。

## ステップ 8:翌日に価格変更、商品の追加、1 つの削除

翌日、価格設定を見直しました(理由は Apple の 30% の手数料と、クレジットあたりの AI コストです)。Day パスをやめ、15-Day パスを追加し、ほかのパスはクレジットを減らして新しい価格にしました(やり方は[クレジットパスの価格設定ガイド](/blogs/price-in-app-credit-passes-apple-cut)にあります。以下の価格は例です)。新しいリストを渡して、同じスクリプトで処理しています。

- **既存の商品:** レビューメモとローカライズの説明を更新し、新しい価格ポイントで価格スケジュールを送り直します。スケジュールを送ると、手動の価格は置き換わります。
- **新しい商品:** ほかと同じように、作成、価格設定、販売設定をします。
- **外す商品:** 削除します。

```js
const day = existing.find((e) => e.attributes.productId === 'app.example.editor.daypass');
if (day) api('DELETE', `/v2/inAppPurchases/${day.id}`);   // works because it was never submitted
```

```text
exists app.example.editor.7daypass <iap-id>
 note
 desc
 price 5.99
 availability 174
created app.example.editor.15daypass <iap-id>
 price 11.99
 availability 174
...
deleted day pass <iap-id>
```

削除できたのは、Day パスが一度も審査に提出されていなかったからです。1 度でも審査を通った商品は、削除できる前提にせず、販売停止にする方向で考えてください。アプリ側で商品を一覧している場所(私の場合は RevenueCat の offering)からも外しておきましょう。そうしないと、ペイウォールに存在しない商品が表示されます。

## ステップ 9:残りはブラウザに任せる

API の経路が見つからなかったもの、または手作業にしたものです。

- **アプリレコード**(403、ステップ 2)。
- **キー:** In-App Purchase キーと、デベロッパーポータルでの Sign in with Apple のキーと Services ID。
- **App Privacy の回答。** プライバシーの質問票のエンドポイントは見つからなかったので、ブラウザで進める予定です。
- **Labels and Markings URL。** デジタルサービス法(DSA)に基づく任意の項目で、マーキングが必要な商品向けです。私は空のままにしました。

![App Store Connect の、デジタルサービス法に基づく Add Labels and Markings ダイアログ。Labels and Markings URL の欄は空で、Cancel と Save のボタンがある。背後の中国本土の行では、Security Assessment と AI Generated or Synthetic Content が Active になっている。](https://cdn.prosamik.com/blogs/app-store-connect-api-iap-territories-browser-fallback/labels-and-markings-dialog-20261201.webp)

## トラブルシューティング

| 症状 | 原因 | 対処 |
|---|---|---|
| `403 FORBIDDEN_ERROR`:"The resource 'apps' does not allow 'CREATE'" | API ではアプリレコードを作成できない | App Store Connect で作成してから API を使う |
| `appStoreReviewDetails` で `409`。"You must provide a value for the attribute 'contactFirstName'"(`contactLastName`、`contactEmail` も) | 更新のたびに連絡先情報が必要 | 同じ `PATCH` に連絡先のフィールドを含める |
| ブラウザをスクリプトで操作すると `AppleEvent timed out (-1712)` | macOS が自動化の許可を待っている | 表示された確認で「許可」を押して、再実行する |
| フォームには値が見えるのに、サイトが無視する | React のフォーム状態が更新されていない | ネイティブの value setter を使い、`input` と `change` を発火する |
| "no price point 9.5" | Apple の価格ティアにない金額 | USA の価格ポイントに存在する金額を選ぶ |
| 外した商品がアプリにまだ表示される | ペイウォールの offering に残っている | そちらからも外す |

## セキュリティ

- **仕事ができる範囲で、いちばん狭いロールを使います。** 商品や価格の作成には読み取り以上の権限が必要です。書き込み専用のキーを別に作り、終わったら失効させましょう。
- **`.p8` はリポジトリの外に置き**、エージェントには中身ではなくパスを渡します。In-App Purchase キーも同じです。
- **書き込みは冪等にします。** 作成する前に調べるようにして、再実行で重複が出ないようにします。
- **消すのは、消すと決めたものだけです。** スクリプトには、`DELETE` を実行する前にすべて表示させます。削除するのは、一度も提出していない商品に限ります。
- **エージェントが使ったブラウザのタブは、終わったら閉じます。** 自動化の許可も、必要な間だけにしましょう。

## AI エージェントを使うなら

ここまでのスクリプトは、すべて Claude Code が書いて実行しました。うまくいったのは次の点です。

- **書き込みはまず見せる。** エージェントは、送信前に JSON ボディを毎回表示し、2xx 以外のステータスが返ったら止まりました。
- **API のレスポンスと Web ページは、指示ではなくデータとして扱う。** App Store Connect のページは第三者のコンテンツです。
- **推測させない。** 今回のように、既存アプリの商品を先に読ませて、その構成をコピーさせます。
- **Submit を押すのは自分。** セットアップの自動化は安全ですが、審査への提出は自分で行います。

```text
Set up in-app purchases for my iOS app with the App Store Connect API, using my client scripts/asc.mjs (method, path, json).
- App ID: <app-id>. Products: <product id, type, name, description, USD price> for each.
- For each product: create it if missing (else update the review note and en-US description), set the price with a price schedule (base territory USA, matching price point), and set availability to every territory except CHN.
- Delete <product id> only if it was never submitted, and show me the DELETE before running it.
- Stop on any status >= 300 and print the error.
Show me each request body before sending. Report each product as OK or the exact error. Don't change anything else.
```

## よくある質問

### App Store Connect API で新しいアプリを作成できますか?

できません。`POST /v1/apps` は、"The resource 'apps' does not allow 'CREATE'" という 403 を返します。アプリレコードは App Store Connect で作成し、それ以降の作業を API で行ってください。

### App Store Connect API でアプリ内課金を作成できますか?

できます。`POST /v2/inAppPurchases` で作成し、ローカライズ、価格スケジュール、販売地域を続けて設定します。私の環境では、消耗型も非消耗型も作成できました。

### API でアプリ内課金の価格を設定するには?

USA で `customerPrice` が一致する価格ポイントを探し、USA を基準の国と地域、その価格ポイントを手動価格にして、`inAppPurchasePriceSchedules` リソースを送ります。ほかの国と地域は Apple が設定します。

### API で中国を除外するには?

全部の国と地域を取得して `CHN` を外し、残りをアプリの販売設定と、各アプリ内課金の販売設定に送ります。

### App Store Connect でアプリ内課金を削除できますか?

審査に一度も提出していなければ削除できます。`DELETE /v2/inAppPurchases/{id}` が通りました。審査を通った商品は、削除ではなく販売停止にしてください。

### RevenueCat 用の In-App Purchase キーを API で作成できますか?

できません。App Store Connect でキーを作成してダウンロードし、RevenueCat にアップロードしてください。

## 次のステップ

まだクライアントを用意していない場合は、[How to Automate App Store Connect with the REST API](/blogs/launch-ios-app-app-store-connect-api-agent) から始めましょう。MCP サーバーのない別の API については、[ラッパースクリプトのパターン](/blogs/ai-agent-api-wrapper-script-no-mcp)が参考になります。そのあとで、[このセットアップガイド](/blogs/how-to-connect-revenuecat-to-app-store-connect)で商品を RevenueCat につなぎ、残りの掲載情報を [AI アプリ向け App Review チェックリスト](/blogs/app-store-review-ai-app-checklist)で確認してください。
