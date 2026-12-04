---
title: RevenueCat の仮想通貨で、2つの iOS アプリと Web のクレジット残高を共有する方法
seoTitle: RevenueCat 仮想通貨で iOS アプリ間のクレジットを共有する
description: RevenueCat の仮想通貨で、2つの iOS アプリと Web サイトのクレジット残高を1つにまとめる方法。プロジェクトは1つ、アプリごとの付与量、Webhook の対応表、rc CLI の失敗例も紹介します。
category: Apple App Store
publishedAt: 2026-12-01T02:12:45+05:30
updatedAt: 2026-12-01T03:20:33+05:30
order: 94
readTime: 15 min
primaryKeyword: revenuecat 仮想通貨
keywords: [revenuecat 仮想通貨, revenuecat cli, アプリ間 クレジット 共有, revenuecat 複数アプリ 1プロジェクト, revenuecat webhook クレジット, virtual_currency_transaction webhook, revenuecat 商品の付与, revenuecat test store]
related: [price-in-app-credit-passes-apple-cut, revenuecat-mcp-server-setup-paywalls-swiftui, revenuecat-tutorial-for-ios-dashboard-setup, build-video-editor-app-iphone-swiftui]
subclipBlurb: Subclip の AI Video Editor と Viral Captions は、この方法で1つの RevenueCat プロジェクトを共有しています。どちらの iPhone アプリで買っても、Web で買っても、クレジットは同じ Subclip アカウントに入ります。
rankizzBlurb: Rankizz は、このような開発者向けガイドの検索順位や AI 検索での引用を、Web アプリ、REST API、MCP で追跡できます。
---

このガイドを読み終えると、2つの iPhone アプリと Web サイトが、1つのアカウント残高にクレジットを売れるようになります。アプリ A で買ったパス、アプリ B で買ったパス、Web で買ったプランがすべて同じクレジットに加算され、ユーザーはサインインしていればどこでも使えます。同じ種類のパスでも、アプリごとに付与量を変えられます。

対象は、1つのアカウント基盤に複数のアプリがあり、RevenueCat で消耗型のパスやクレジットパックを売っている開発者です。必要なものは、RevenueCat のプロジェクト、App Store Connect の商品、ユーザーアカウントと Webhook エンドポイントを持つサーバー、できれば `rc` CLI です。Subclip の AI Video Editor と Viral Captions で使っているのが、まさにこの構成です。

![図:iPhone アプリ A と iPhone アプリ B が、どちらも1つの RevenueCat プロジェクトに購入を送ります。プロジェクトには2つの App Store アプリと Test Store、商品、パッケージ、オファリング、premium エンタイトルメント、仮想通貨 WEEK_CREDITS、HALF_CREDITS、MONTH_CREDITS、LIFE_CREDITS と商品ごとの付与量(100ユニット = 1クレジット)があります。RevenueCat はサーバーの Webhook を呼び出し、サーバーは Authorization ヘッダーを確認して、アプリ内課金の VIRTUAL_CURRENCY_TRANSACTION イベントを処理します。商品と通貨の対応表が一致する場合だけ、パスの期間を記録し、イベント ID ごとに1回だけクレジットを1つのアカウント残高へ付与します。Web サイト独自のチェックアウトも同じアカウントに書き込み、アプリは GET /billing/access から残高を読みます。](https://cdn.prosamik.com/blogs/revenuecat-virtual-currency-shared-credits/shared-credits-architecture-20261201b.webp)

## 2つのアプリで1つのプロジェクトを使う理由

2つ目の iPhone アプリを追加したとき、エージェントは既存の RevenueCat プロジェクトの、1つ目のアプリの隣にそのアプリを入れました。あとから気づいて、なぜ新しいプロジェクトを作らなかったのか、作ったほうがいいのかを聞きました。返ってきた答えに納得して、1つのままにしました。

- **クレジット残高が1つ。** どちらのアプリで買ってもそのユーザーの1つのアカウントに入り、どちらのアプリにサインインしても使えます。
- **作り直しが要らない。** 購入をクレジットに変える Webhook は両方のアプリをすでにカバーしていて、エンタイトルメントもオファリングも顧客リストも同じです。
- **ダッシュボードが1つ。** 2つのアプリの売上を1か所で見られて、アプリ別の絞り込みもできます。
- **管理が楽。** 商品、付与量、Webhook の設定を変える場所が1か所で済みます。

プロジェクトを2つにすると、商品、エンタイトルメント、オファリングを全部コピーして、Webhook を2つ目追加し、サーバーもそれを受け付けるように変える必要があります。それがデプロイされるまでは、新しいアプリの購入はクレジットになりません。アカウントや課金が別々のアプリなら、プロジェクトを分ける意味があります。私のアプリは違います。

直したいのは名前だけです。プロジェクト名がまだ1つ目のアプリの名前のままでした。

## 結論

1. アカウントを共有するアプリは、すべて**1つの RevenueCat プロジェクト**に入れます。どのアプリでも、RevenueCat の app user ID にはアカウント ID を使います。
2. **パスの期間ごとに仮想通貨を作ります**(たとえば7日、15日、30日、無期限)。端数のコストも扱えるように、数量は100分の1単位で持ちます(100ユニット = 1クレジット)。
3. 各通貨に**商品の付与設定(product grants)**を作ります。同じ量を付与したい商品のグループごとに1つの付与設定です。2つのアプリが「7日パス」を同じ通貨で、異なるクレジット量で売ることもできます。
4. プロジェクトの **Webhook** をサーバーに向けます。アプリ内課金の `VIRTUAL_CURRENCY_TRANSACTION` イベントを処理し、商品と通貨の対応表を確認して、イベント ID ごとに1回だけクレジットを付与します。
5. リリース前に、**新しい商品 ID をすべてサーバーの対応表に追加します**。対応表にない商品の購入は、何も起きません。
6. デバッグビルドでは RevenueCat の **Test Store** でテストし、本物の App Store サンドボックスを強制する起動引数も残しておきます。

## 動作確認した環境

| 項目 | 内容 |
|---|---|
| アプリ | iPhone アプリ2つ(SwiftUI)と Test Store アプリ。1つの RevenueCat プロジェクト内 |
| パスの種類 | 消耗型の7日、15日、30日。非消耗型のライフタイム |
| クレジット | 仮想通貨 `WEEK_CREDITS`、`HALF_CREDITS`、`MONTH_CREDITS`、`LIFE_CREDITS`(廃止した1日パス用の通貨もあり) |
| サーバー | Next.js、Better Auth、Postgres、RevenueCat の Webhook ルート |
| ツール | `rc` CLI(RevenueCat のコマンドラインツール)を Claude Code から操作 |
| プレースホルダー | `<project-id>`、`prod_<id>`、`pkg_<id>`、`app.example.editor` |

## ステップ1:どのアプリでも同じ app user ID を使う

どのアプリでも、RevenueCat は匿名 ID ではなく自分のアカウント ID で設定します。そうすれば、どのアプリで買っても購入はアカウントに紐づきます。

```swift
// After sign-in. The public SDK key is the only key in the app.
Purchases.configure(withAPIKey: publicSDKKey, appUserID: account.id)
Purchases.shared.attribution.setAttributes(["app": "editor-ios"])
```

最初の購入のあと、RevenueCat 上にアカウント ID の顧客が表示されるはずです。`$RCAnonymousID:...` になっていたら、サインイン前に購入されています。私のサーバーは匿名 ID を無視するので、ペイウォールを出す前にサインインを必須にしてください。

## ステップ2:パスの期間ごとに通貨を1つ作る

仮想通貨は、RevenueCat が顧客ごとに持つ残高で、**product grants** で増えます。「商品 X が買われたら N ユニット加算する」という設定です。私はパスの期間ごとに通貨を1つ作りました。サーバーが通貨コードを見て、パスの有効期間を判断するからです。

```ts
const PASS_DURATION_MS = {
  WEEK_CREDITS: 7 * DAY,
  HALF_CREDITS: 15 * DAY,
  MONTH_CREDITS: 30 * DAY,
}; // LIFE_CREDITS never expires
```

15日パスを追加したときは新しい通貨が必要になり、CLI の raw API コマンドで作りました。

```bash
rc api POST /projects/<project-id>/virtual_currencies --body '{
  "code": "HALF_CREDITS",
  "name": "15-Day Pass Credits",
  "description": "15-Day Pass credits in hundredths; 100 units equals one displayed credit.",
  "product_grants": [
    { "product_ids": ["prod_<editor-15day>", "prod_<test-15day>"], "amount": 18000, "expire_at_cycle_end": false }
  ]
}'
```

通貨が JSON で返ってきて、`"state":"active"` になっているはずです。`18000` ユニットは180クレジットです。

## ステップ3:アプリごとに別の付与設定で量を変える

[パスの価格を見直した](/blogs/price-in-app-credit-passes-apple-cut)あと、新しいアプリの7日パスは90クレジット、古いアプリの7日パスは250クレジットのままです(金額は例で、実際の数字ではありません)。どちらも「7日パスのクレジット」なので `WEEK_CREDITS` に残し、付与設定を2つに分けます。

![図(金額は例):4つの通貨と、それぞれの商品の付与設定。WEEK_CREDITS は、アプリ A の7日パスとテスト用商品が25000ユニット(250クレジット)、アプリ B の7日パスが9000(90クレジット)。15日パス用に新しく作った HALF_CREDITS は、アプリ B の15日パスとテスト用商品が18000(180クレジット)。MONTH_CREDITS は、アプリ A の30日パスとテスト用商品が25000(250クレジット)、アプリ B の30日パスが27000(270クレジット)。LIFE_CREDITS は、両方のアプリのライフタイムとテスト用商品が120000(1,200クレジット)。通貨コードはサーバーにパスの有効期間を伝え、付与設定は RevenueCat に付与するクレジット量を伝えます。新しい期間のパスには新しい通貨を作り、アプリごとに量を変えるときは同じ通貨に新しい付与設定を足します。](https://cdn.prosamik.com/blogs/revenuecat-virtual-currency-shared-credits/product-grants-per-app-20261201b.webp)

```bash
rc api POST /projects/<project-id>/virtual_currencies/WEEK_CREDITS --body '{
  "product_grants": [
    { "product_ids": ["prod_<appA-7day>", "prod_<test-7day>"], "amount": 25000, "expire_at_cycle_end": false },
    { "product_ids": ["prod_<appB-7day>"], "amount": 9000, "expire_at_cycle_end": false }
  ]
}'
```

**更新すると、付与設定のリストが丸ごと置き換わります。** 先に現在の付与設定を読み出し(`rc api GET /projects/<project-id>/virtual_currencies`)、変更を加えて、全部を送り直してください。新しい付与設定だけを送ると、もう一方のアプリの商品がクレジットを付与しなくなります。

最終的なルールはこうです。パスの**期間**が新しければ新しい通貨、アプリごとの**量**が違うなら同じ通貨の中に新しい付与設定を足します。

## ステップ4:商品、パッケージ、エンタイトルメントをつなぐ

各商品は、アプリが表示するオファリングのパッケージに入れて、エンタイトルメントにも紐づける必要があります。`rc` ならコマンド数本で済みます。

```bash
P=<project-id>
rc products create --project-id $P --store-id app.example.editor.15daypass \
  --type consumable --app-id <app-B-id> --display-name "15-Day Pass" --json --no-input
rc packages create <offering-id> --project-id $P --lookup-key '$rc_custom_15_day_pass' \
  --display-name "15-Day Pass" --json --no-input
rc packages attach <package-id> prod_<editor-15day> prod_<test-15day> --project-id $P --json --no-input
rc entitlements attach <entitlement-id> prod_<editor-15day> prod_<test-15day> --project-id $P --json --no-input
```

ほかのアプリが使っているパッケージを消さずに、1つのアプリだけ商品を外したいときは、detach します。`rc packages detach <package-id> prod_<old-day-pass> --project-id $P` です。これで、古いアプリは自分の1日パスを売り続けたまま、新しいアプリだけ1日パスがなくなりました。

## ステップ5:Webhook イベントをサーバーでクレジットに変える

RevenueCat で、認証ヘッダーの値つきでサーバーに Webhook を追加します。サーバーはヘッダーを確認し、購入以外のイベントは無視して、商品が同じ通貨に対応しているときだけ付与を信用します。

```ts
if (!authorized(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
const event = payload.event;
if (event.type !== "VIRTUAL_CURRENCY_TRANSACTION" || event.source !== "in_app_purchase") {
  return NextResponse.json({ received: true, ignored: true });
}
for (const adj of event.adjustments ?? []) {
  const code = adj.currency?.code;
  if (adj.amount > 0 && passCurrencyForProduct(event.product_id) === code) {
    await recordPassPurchase({ eventId: `${event.id}:${code}`, userId, currencyCode: code, productId: event.product_id });
  }
}
// then grant adj.amount / 100 credits, keyed on `${event.id}:${code}` so a retry can't double-grant
```

大事な点がいくつかあります。

- **シークレットは定数時間で比較します**(`timingSafeEqual`)。ヘッダーがなければ拒否します。
- **失効(expiration)は無視します。** 私のアプリではクレジットは持ち越されるので、アクセスやクレジットを増やすのは `source: in_app_purchase` だけです。
- **返金も処理します。** 返金は、理由が `CUSTOMER_SUPPORT` の `CANCELLATION` と、マイナスの通貨調整として届きます。その取引のパスは、行を消さずに失効させてください。購入イベントが再送されても、もう一度記録されません。
- **書き込みはすべて、イベント ID で冪等にします。** RevenueCat は失敗した配信を再試行します。

対応表は、商品 ID(RevenueCat の `prod_` ID とストア識別子の両方)から通貨コードへの単純なリストです。

```ts
const PASS_PRODUCTS: ReadonlyArray<readonly [string, PassCurrency]> = [
  ["prod_<appB-7day>", "WEEK_CREDITS"],
  ["app.example.editor.7daypass", "WEEK_CREDITS"],
  ["prod_<appB-15day>", "HALF_CREDITS"],
  ["app.example.editor.15daypass", "HALF_CREDITS"],
  // ... every product in every app, plus Test Store products
];
```

安全網として、サーバーは照合も行います。残高チェックのとき(ユーザーごとに最大5分に1回)、RevenueCat の REST API で顧客の購入を一覧取得し、取りこぼしを記録します。それでも対応表は必要なので、ステップ6の代わりにはなりません。

## ステップ6:リリース前に新しい商品を対応表へ追加する

これは、実際に私がやってしまったミスです。新しいアプリの商品と付与設定を作ったあと、エージェントは「サーバーの商品とパスの対応リストに新しい iPhone 商品 ID が必要です。それはあなたがデプロイする同じ変更に入ります」と言いました。追加する行も挙げたのに、実際には追加していませんでした。

翌日にサーバーをデプロイしましたが、デプロイ後に確認すると、新しいアプリの商品 ID はまだ対応表のファイルに入っていませんでした。エージェントは行をレポートに書いただけで、コードには書いていなかったのです。変更するよう指示しました。それまでの間、新しいアプリでパスを買うと、ユーザーは課金され、RevenueCat は通貨を付与するのに、私のサーバーは商品がリストにないので無視していたはずです。修正は対応表のファイルに8行足して、デプロイし直すだけでした。

それ以来、新しい商品を追加するときのチェックリストはこうしています。

1. App Store Connect に商品がある。
2. RevenueCat に商品があり、パッケージに入っていて、エンタイトルメントにも紐づいている。
3. 通貨の付与設定に、正しい量で商品が入っている。
4. **商品 ID とストア識別子が、サーバーの対応表に入っていて、デプロイ済み。**
5. サンドボックスで購入して、クレジットが届くのを確認した。

## ステップ7:まず Test Store、次にサンドボックスでテストする

RevenueCat の Test Store なら、App Store Connect なしで購入をテストできます。購入ダイアログは出ますが、課金はされません。デバッグビルドでは Test Store のキー、リリースビルドでは App Store のキーを使い、デバッグでも本物のサンドボックスを強制できる起動引数を用意します。

```swift
private static var apiKey: String {
    #if DEBUG
    if !ProcessInfo.processInfo.arguments.contains("-appStoreSandbox") { return testStorePublicKey }
    #endif
    return appStorePublicKey
}
```

Test Store の商品は別の商品なので、専用の付与設定と、サーバーの対応表の専用の行が必要です(図の各付与設定に「テスト用商品」が入っているのはそのためです)。購入後は、Webhook が少し遅れて届くので、サーバーから残高を何度か読み直してください。

## 最初にハマったこと

| 症状 | 原因 | 対処 |
|---|---|---|
| `http_error: upstream returned a non-JSON HTTP 405 response (Method Not Allowed)` | `rc api PATCH` で通貨を更新した | 同じ通貨のパスに `POST` を送る |
| JSON のパースエラーが出て、`rc api --help` を見ることになった | リクエストボディに `--data` を使った | `rc api` は `--body` を取る(JSON 文字列、`@file`、標準入力なら `@-`) |
| `parameter_error: '' is too short` | zsh では `set -- $pair` で文字列が単語に分割されず、パッケージ ID が空になった | zsh では `set -- ${=pair}` を使うか、bash の配列を使う |
| `unknown flag: --product-id` | `rc packages attach` のフラグを推測で指定した | ID は位置引数: `rc packages attach <package-id> <product-id>...` |
| `requires at least 2 arg(s), only received 1` | 同じ zsh の単語分割の問題 | もう一度 `${=pair}` を使う |
| 新しいアプリで買ったパスがクレジットにならないところだった | 商品 ID はレポートに書かれただけで、サーバーの対応表には追加されず、そのままデプロイされた | 追加して再デプロイし、サンドボックスで1回購入して確認する |
| 「なぜ新しいプロジェクトがないの?」 | 2つ目のアプリは、意図的に1つ目のアプリのプロジェクトに追加した | 1つのアカウント基盤には1つのプロジェクト。名前が紛らわしければ変更する |

## トラブルシューティング

| 症状 | 原因 | 対処 |
|---|---|---|
| 購入は成功するのにクレジットが付かない | 商品が通貨の付与設定に入っていない | `rc api GET /projects/<project-id>/virtual_currencies` で商品 ID を確認する |
| RevenueCat ではクレジットが付与されたのに、サーバーには反映されない | 商品がサーバーの対応表にない、または Webhook の認証に失敗した | 対応表と、RevenueCat の Webhook 配信ログを確認する |
| Webhook が 500「did not map to a user」を返す | 匿名の app user ID で購入された | サインイン後にアカウント ID で RevenueCat を設定する |
| もう一方のアプリのパスが付与されなくなった | 通貨の更新で、そのアプリの付与設定が置き換わった | 全アプリの商品を含む付与設定のリスト全体を送り直す |
| クレジットが2倍になった | 再送された Webhook が2回処理された | すべての書き込みを、イベント ID と通貨のキーで冪等にする |
| デバッグ購入が App Store サンドボックスに届かない | デバッグビルドは Test Store のキーを使う | `-appStoreSandbox`(または同等の引数)つきで起動する |

## セキュリティ

- **アプリに入れるのは公開 SDK キーだけです。** アプリが持つのは RevenueCat の公開キーで、REST API のシークレットと Webhook のシークレットはサーバーに置きます。[iOS アプリにシークレットを入れない方法](/blogs/keep-secrets-out-of-ios-app-ai-coding-agents)も参照してください。
- **Webhook を認証します。** 認証ヘッダーを定数時間で確認し、なければ 401 を返します。
- **イベントだけでなく、対応表も信用の根拠にします。** 商品が、イベントが調整した通貨と同じ通貨に対応しているときだけ、パスを付与します。
- **クレジットはサーバー側で管理します。** アプリはサーバーから残高を読むだけで、自分で決めません。
- **CLI の権限は絞ります。** エージェントが作業しているプロジェクトだけに限定した RevenueCat のキーを使います。

## AI エージェントに任せるなら

- **まず状態を読ませます。** 何かを変える前に、商品、パッケージ、通貨を一覧させ、送ろうとしている付与設定の全体を出力させます。
- **破壊的なコマンドは見せさせます。** 商品の detach、パッケージの削除、付与設定の置き換えは、先に表示して承認します。
- **対応表は、説明ではなく編集させます。** 「この行を追加する必要があります」より、「この行を追加して、diff を見せて」のほうが確実です。
- **RevenueCat のシークレットキーをチャットに貼らないでください。** CLI には、専用の認証フローでログインします。

```text
Check my RevenueCat setup for shared credits. Read only; don't change anything.
1. With the rc CLI, list the project's apps, products, packages per offering and virtual currencies with their product grants.
2. For every product in an offering, confirm it is in exactly one currency grant and report the amount in credits (units / 100).
3. Open my server's product-to-currency mapping at <path>. Report every RevenueCat product ID or store identifier that is in a grant but missing from the mapping, and every mapped product whose currency differs from its grant.
4. Report anything sold under an anonymous app user ID if the API shows it.
Report each step as OK or the exact problem. Don't change anything else.
```

## よくある質問

### 2つの iOS アプリで1つの RevenueCat プロジェクトを共有できますか?

できます。両方の App Store アプリを1つのプロジェクトに追加し、どちらでも同じ app user ID(自分のアカウント ID)を使ってください。どちらのアプリからの購入も、同じ顧客のものになります。

### 複数アプリでは、RevenueCat のプロジェクトは1つにすべきですか、2つにすべきですか?

アプリがアカウントとクレジットを共有しているなら1つです。アカウントや課金が別々の場合だけ2つにします。プロジェクトを2つにすると、商品、エンタイトルメント、オファリングが重複し、Webhook も2つ目が必要になるからです。

### 同じ仮想通貨で、アプリごとに付与量を変えられますか?

変えられます。通貨は商品の付与設定のリストを持っていて、それぞれが独自の商品 ID と量を持ちます。アプリごとの商品を、それぞれ別の付与設定に入れてください。

### rc CLI で仮想通貨を更新するにはどうしますか?

`rc api POST /projects/<project-id>/virtual_currencies/<CODE> --body '<json>'` を使います。私の環境では `PATCH` は 405 になりました。ボディの `product_grants` は既存のリストを置き換えるので、すべての付与設定を含めてください。

### 購入してもクレジットが付かないのはなぜですか?

多くの場合、商品が通貨の付与設定に入っていないか、サーバーの商品対応表に入っていないかです。両方を確認してから、RevenueCat の Webhook 配信ログを見てください。

### RevenueCat の Test Store とは何ですか?

App Store Connect なしで購入をテストできる、RevenueCat のストアです。購入ダイアログは出ますが、課金はされません。専用のキーと専用の商品を使うので、専用の付与設定と対応表のエントリも必要です。

### クレジットは RevenueCat と自前のサーバーのどちらに持つべきですか?

残高は RevenueCat の仮想通貨に持てますが、購入で何を付与するか、操作にいくらかかるかは、自分のサーバーで決めるべきです。私のサーバーは各パスを記録してクレジットをミラーしているので、Web と2つのアプリは、そこから1つの数字を読んでいます。

## 次のステップ

各パスに何クレジットを付けるか決めたいときは、[アプリ内クレジットパスで赤字にならない値付けの方法](/blogs/price-in-app-credit-passes-apple-cut)を読んでください。アプリ内課金そのものの作成は、[API では進まないときの App Store Connect でのアプリ設定](/blogs/app-store-connect-api-iap-territories-browser-fallback)を参照してください。RevenueCat の基本は、[RevenueCat ダッシュボード設定チュートリアル](/blogs/revenuecat-tutorial-for-ios-dashboard-setup)と [RevenueCat MCP サーバーのガイド](/blogs/revenuecat-mcp-server-setup-paywalls-swiftui)にあります。この構成を使っているアプリは、[Subclip](subclip:inline-shared-credits) の一部です。

こうしたガイドが検索で上位に出るか、AI の回答で引用されるかを確認するには、[Rankizz](rankizz:inline-guide-tracking) でキーワードと AI 検索での引用を追跡できます。
