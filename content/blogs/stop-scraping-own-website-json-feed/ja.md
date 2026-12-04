---
title: 自分のサイトをアプリからスクレイピングするのをやめる方法(データを JSON フィードに移してフォールバックを残す)
seoTitle: 自社サイトのスクレイピングをやめる iOS アプリの JSON フィード化
description: iOS アプリの HTML スクレイピングを、Next.js API の JSON フィードに置き換える方法です。フォールバックを残してアプリを先にリリースし、一覧をキャッシュしてオフラインでも表示します。
category: Apple App Store
publishedAt: 2026-12-01T02:13:14+05:30
updatedAt: 2026-12-01T02:13:14+05:30
order: 112
readTime: 12 min
primaryKeyword: アプリ API スクレイピング 違い
keywords: [アプリ API スクレイピング 違い, 自社サイト スクレイピング やめる, iOS アプリ JSON フィード, Swift キャッシュ 先に表示, Next.js Route Handler JSON, iOS HTML パース 壊れる, API 後方互換 iOS, Swift URLSession JSON キャッシュ, アプリとサイトの HTML を切り離す]
related: [build-video-editor-app-iphone-swiftui, host-nextjs-on-vps-with-coolify, llms-txt-and-markdown-twins-for-ai-agents, render-video-wkwebview-iphone-avassetwriter]
subclipBlurb: iPhone 向け AI Video Editor by Subclip は、この記事で紹介する subclip.app のフィードから 281 個のモーショングラフィックステンプレートを読み込んでいます。ポスターもプレビューも JSON 1 回の返答で届きます。
rankizzBlurb: Rankizz は、開発者向けガイドが Google で上位に出ているか、AI 検索に引用されているかを追跡できます。Web アプリ、REST API、MCP サーバーが使えます。
---

アプリが自分のサイトの HTML からデータを読んでいると、そのページをデザインし直した日に壊れます。直し方はシンプルです。アプリに必要な項目を JSON エンドポイントに足して、アプリはまずそちらを読み、サーバー側の変更が反映されるまでの間だけ、古い HTML パースをフォールバックとして残します。この記事を読めば、リリースの順番を気にせず切り替える方法と、一覧をキャッシュしてオフラインでも表示する方法がわかります。

実際に私の iPhone アプリで起きたことです。AI Video Editor by Subclip は、subclip.app にある 281 個のモーショングラフィックステンプレートを表示します。名前とカテゴリーはきちんとした API から取れていたのに、各テンプレートのポスター画像とプレビュー動画は、公開ギャラリーページから正規表現で拾っていました。以下のコードは、実際の Swift と Next.js のファイルを簡略化したものです。

![図: 変更前は、iPhone アプリが検索 API から名前とカテゴリーを取り、公開ギャラリーの HTML をダウンロードして正規表現でポスターとプレビューのリンクを拾っていました。ページのレイアウトが変わると壊れます。変更後は、アプリはまずキャッシュ済みの一覧を表示し、検索 API の 1 回の返答で name、category、posterUrl、previewUrl、portrait を受け取ります。posterUrl がないエントリーがあるときだけギャラリーページを取得し、一覧は Caches フォルダーの web-templates.json に保存します。テンプレートのコードは、使うときにだけダウンロードします。](https://cdn.prosamik.com/blogs/stop-scraping-own-website-json-feed/templates-feed-before-after-20261201.webp)

## 自分のサイトをスクレイピングすると何が困るのか

両方とも自分のものだから大丈夫、と思いがちですが、そうではありません。

- **ページは人間向けに作られています。** ギャラリーをデザインし直す人は訪問者のことを考えていて、マークアップを grep しているアプリのことは考えていません。レイアウトの変更、項目名の変更、フレームワークのバージョン違いで、正規表現に見えるものがひっそり変わります。
- **アプリはすぐに直せません。** Web ページは 1 回のデプロイで直せますが、壊れたアプリは新しいビルド、App Review、ユーザーのアップデートを待つことになります。
- **静かに壊れます。** 私の場合、クラッシュはしません。テンプレートは名前つきで表示されますが、サムネイルもプレビューもないグレーのカードになります。エラーが出ないので、誰も報告してくれません。
- **重いです。** アプリは更新のたびにギャラリーページ全体をダウンロードして、数百個のリンクを読むだけでした。

Claude にこのリスクを最初に指摘されたとき、私は「ごめん、よくわからなかった」と返しました。わかりやすく言うとこうです。アプリは詳細をアプリ向けの一覧から、画像を人間向けのページから取っていて、人間向けのページはいつか変わります。

## 先に結論

1. アプリが何をスクレイピングしているか(ここでは `posterUrl`、`previewUrl`、向き)を調べ、サーバーがすでにその値を持っているか確認します。
2. アプリがすでに呼んでいる JSON エンドポイントに、それらを追加します。項目の追加は既存のクライアントを壊しません。
3. アプリ側では、JSON の項目があればそれを使い、ないときだけ HTML を取得してパースします。
4. アプリは準備ができたらリリースし、サーバーも準備ができたらデプロイします。どちらが先でも動きます。
5. 最後に取得できた一覧を端末にキャッシュして、まずそれを表示し、通信が終わったら置き換えます。
6. すべてのサーバーが新しい項目を返すようになったら、HTML のフォールバックを削除します。

## 検証した環境

| 項目 | 内容 |
|---|---|
| Web | `/api/motion-templates/search` にある Next.js App Router の Route Handler |
| アプリ | SwiftUI の iPhone アプリ、`URLSession`、`JSONSerialization` |
| データ | 281 個のテンプレート(HyperFrames、Remotion、HTML/CSS)。それぞれポスター画像とプレビュー動画つき |
| キャッシュ | アプリの Caches ディレクトリに置いた JSON ファイル 1 つ |
| この記事でのプレースホルダー | `app.example.com`、`/api/templates/search`、`/templates` |

## ステップ 1: アプリが何をスクレイピングしているか調べる

アプリの中で HTML をパースしている箇所を探します。私のアプリでは、ある関数がギャラリーページに埋め込まれたページデータに正規表現をかけていました。

```swift
static func media(fromGallery html: String) -> [String: (poster: String, preview: String, portrait: Bool)] {
    let s = html.replacingOccurrences(of: "\\\"", with: "\"")
    let re = try! NSRegularExpression(pattern:
        #"\{"key":"([a-z0-9-]+/[a-z0-9-]+)","name":"[^"]*","href":"[^"]*","engineName":"[^"]*","posterUrl":"([^"]+)","previewUrl":"([^"]+)","portrait":(true|false)\}"#)
    // ... collect key -> (poster, preview, portrait)
}
```

このパターンは、Web フレームワークがページにシリアライズするデータの項目の順番とエスケープの仕方にぴったり依存しています。ギャラリーのコンポーネントを少し変えただけで壊れます。スクレイパーが取り出している値をすべて書き出してください。それが、フィードに必要な項目です。

## ステップ 2: JSON フィードに項目を追加する

ページがその値をどこから持ってきているか確認します。私の場合、サーバー上のテンプレートのレコードにはすでに `posterUrl`、`previewUrl`、`width`、`height` がありました。検索フィードに入っていなかっただけです。変更は Route Handler の 3 行でした。

```ts
export const revalidate = 3600;

export async function GET(request: Request) {
  const entries = templatesIn({ kind: 'hub' }).map((t) => ({
    key: t.key,
    name: t.name,
    href: templatePath(t),
    engineName: engineName(t.engine),
    categoryName: categoryName(t.category),
    summary: t.summary ?? '',
    // Card media for the apps, so they never parse the gallery page.
    posterUrl: t.posterUrl,
    previewUrl: t.previewUrl,
    portrait: t.height > t.width,
  }));
  return NextResponse.json({ entries }, {
    headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' },
  });
}
```

項目の追加は後方互換です。このフィードを使っているサイトの検索ボックスも、読まない項目は無視します。アプリがこの形に依存しているとコメントに書いておけば、次に触る人が項目を削らずに済みます。

デプロイ後に curl で、新しい項目が見えるはずです。

```bash
curl -s "https://app.example.com/api/templates/search?locale=en" | head -c 400
```

## ステップ 3: まずフィードを読み、だめならページにフォールバックする

アプリはサーバーのデプロイを待つべきではありません。それに、古いサーバー(や CDN にキャッシュされた古い返答)がしばらく古い形を返すこともあります。そこでアプリは、新しい項目があればそれを使い、どれかのエントリーに項目が足りないときだけページを取得します。

```swift
let list = try await fetch("https://app.example.com/api/templates/search?locale=en")
let entries = (try JSONSerialization.jsonObject(with: list) as? [String: Any])?["entries"] as? [[String: Any]] ?? []

// Older servers don't send media. Only then read it from the public page.
var media: [String: (poster: String, preview: String, portrait: Bool)] = [:]
if entries.contains(where: { $0["posterUrl"] == nil }),
   let page = try? await fetch("https://app.example.com/templates") {
    media = Self.media(fromGallery: String(decoding: page, as: UTF8.self))
}

let templates = entries.compactMap { e -> WebTemplate? in
    guard let key = e["key"] as? String, let name = e["name"] as? String else { return nil }
    let m = media[key]
    return WebTemplate(key: key, name: name,
                       poster: (e["posterUrl"] as? String) ?? m?.poster,
                       preview: (e["previewUrl"] as? String) ?? m?.preview,
                       portrait: (e["portrait"] as? Bool) ?? m?.portrait ?? false)
}
```

押さえておきたい点が 3 つあります。

- **フォールバックは `try?` です。** ページの取得や正規表現が失敗しても、テンプレートは画像なしで表示されます。一覧が読み込めるかどうかを決めるのは、あくまでフィードです。
- **項目ごとにフォールバックします。** 各項目はフィードの値を優先し、フィードにないときだけスクレイピングした値を使います。
- **日付つきのコメントを残します。** 私のコードには、フォールバックは「すべてのサーバーが返すようになったら消せる」と書いてあります。このメモがないと、使わないコードが永遠に残ります。

サーバーをデプロイする前に実機で確認しました。281 個のテンプレートすべてにサムネイルが出ました。フォールバック経由です。デプロイ後は、同じビルドがフィードを使うようになり、ページはまったくダウンロードされません。

## ステップ 4: 一覧をキャッシュして、バックグラウンドで更新する

テンプレートはホーム画面、テンプレートタブ、エディターの Motion シートに出てくるので、一覧はすぐに表示されて、オフラインでも動いてほしいところです。アプリは最後に保存した一覧をまず表示し、通信が返ってきたら置き換えます。

```swift
private var cacheURL: URL {
    FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0]
        .appendingPathComponent("templates.json")
}

func load(force: Bool = false) async {
    if templates.isEmpty, let data = try? Data(contentsOf: cacheURL),
       let cached = try? JSONDecoder().decode([WebTemplate].self, from: data) {
        templates = cached                              // instant, also offline
    }
    guard force || !loading else { return }
    loading = true; defer { loading = false }
    do {
        let next = try await fetchTemplates()           // Step 3
        guard !next.isEmpty else { throw URLError(.zeroByteResource) }
        templates = next
        if let data = try? JSONEncoder().encode(next) { try? data.write(to: cacheURL) }
    } catch {
        if templates.isEmpty { self.error = "Couldn't load templates. Check your connection." }
    }
}
```

- **正常な一覧を空の一覧で上書きしません。** 空の返答はエラーとして扱うので、デプロイに失敗してもキャッシュは消えません。
- **エラーを出すのは、表示するものがないときだけです。** キャッシュがあれば、更新に失敗しても何も言いません。
- **Documents ではなく Caches に置きます。** iOS はストレージが足りなくなると Caches を消すことがありますが、また取得できるデータなら問題ありません。
- **重いデータは使うときに取得します。** 一覧は小さいです。テンプレートのソースコードは、「Use template」をタップしたときにだけ別のエンドポイントから取得します。そのエンドポイントはサインインが必要です。

Web で公開した新しいテンプレートは、アプリのアップデートなしで、次にそれらの画面を開いたときに表示されます。テンプレートタブでプルして更新すると、`load(force: true)` が呼ばれます。

## ステップ 5: どちらが先でもリリースして、あとでフォールバックを消す

アプリは両方の形に対応しているので、リリースの調整はいりません。

| 状況 | アプリの動き |
|---|---|
| 古いサーバー、新しいアプリ | フィードに `posterUrl` がないので、アプリはページを取得してパースします(従来どおり) |
| 新しいサーバー、古いアプリ | 古いアプリは新しい項目を無視して、ページのパースを続けます |
| 新しいサーバー、新しいアプリ | アプリはフィードだけを使い、ページはダウンロードしません |
| オフライン | アプリはキャッシュした一覧を表示し、画像とプレビューはオンラインに戻ったら URL から読み込みます |

サーバーをデプロイして、古いバージョンのアプリが使われなくなったら、フォールバックと正規表現を削除します。それまでは、フィードがそろっていればページは取得されないので、残しておいてもコストはかかりません。

## トラブルシューティング

| 症状 | 原因 | 対処 |
|---|---|---|
| テンプレートの名前は出るのに、カードがグレーのまま | ページの変更後に、スクレイパーがマッチしなくなった | フィードにメディアの項目を追加します。まさにこの切り替えで防げる不具合です |
| デプロイしても新しい項目が出ない | CDN が古い返答をキャッシュしたまま返している(`s-maxage=3600`) | キャッシュの期限を待つか、パージします。その間はアプリがフォールバックします |
| デプロイ後もアプリがページをダウンロードしている | `posterUrl` のないエントリーが 1 つ以上ある | サーバー側でメディアのないテンプレートを探します。判定は「どれか 1 つでも」で、仕様どおりです |
| 初回起動のオフライン時に一覧が空 | まだキャッシュがない | 想定どおりの動きです。初回起動は 1 回だけ通信が必要です |
| フィードの `entries` 配列が空で返る | サーバーのデプロイ失敗、またはフィルターのバグ | 空の返答はエラー扱いなので、アプリはキャッシュした一覧を保ちます。サーバーを直してください |

## セキュリティ

- **公開フィードには公開データだけを返します。** ポスターとプレビューの URL は、もともとページで公開されていました。テンプレートのソースコードは、サインインが必要なエンドポイントの向こうに置いたままです。
- **URL を無条件に信用しません。** アプリは、フィードが指す先から画像と動画を読み込みます。自分の CDN のドメインから配信して、フィードは HTTPS に保ちましょう。
- **クライアントを識別できるようにします。** 私のアプリは `X-Subclip-Client` ヘッダーを送っています。セキュリティ対策ではありませんが、ログでアプリのトラフィックを見分けて、別枠でレート制限をかけられます。
- **公開フィードにキャッシュヘッダーをつけるのはかまいませんが、ユーザーごとのデータではだめです。** ここで `public, s-maxage` が正しいのは、全ユーザーに同じ一覧を返すからです。

## AI エージェントを使うなら

- アプリが自分のドメインの HTML をパースしている箇所を、すべて洗い出してもらいます。手早くできて、効果の大きい点検です。
- API の項目は、削除も名前の変更もせず追加だけしてもらい、デプロイ前に Web の型チェックを実行してもらいます。
- デプロイの前に、現在の本番サーバーに対してアプリをテストしてもらい、フォールバックの経路が動くことを確かめます。
- リスクのわかりやすい説明も頼んでください。私には必要でしたし、それがあったから変更をすぐ決められました。

## エージェントでテストする

```text
Audit my iOS app for scraping of my own website. 1) Search the Swift sources for
NSRegularExpression, "html", and fetches of non-/api/ URLs on my domain, and list each
with file and line. 2) For each one, name the API endpoint that should provide that data
instead, and the fields to add. 3) Don't change any code. Report each step as OK or the
exact error.
```

## よくある質問

### アプリが自分の Web サイトをスクレイピングするのはよくないですか?

アプリが頼っているものについては、よくありません。ページは人間向けに作られていて、デザインの変更で変わりますし、アプリは新しいリリースなしには直せません。JSON エンドポイントなら、安定した約束事として使えます。

### アプリとサーバーを同時にリリースする必要はありますか?

ありません。アプリが新しい JSON の項目を優先し、ないときは古い取得元にフォールバックするようにしておけば、どちらを先にリリースしてもかまいません。

### API に項目を追加すると、既存のクライアントは壊れますか?

通常は壊れません。JSON のクライアントは、読まない項目を無視します。壊れるのは、項目を削除したり名前を変えたりしたときです。

### SwiftUI アプリで一覧をすぐ表示するには、どうすればいいですか?

最後に取得できた返答を Caches ディレクトリのファイルに保存して、まずそれを表示します。そのあとネットワークから更新して、新しい一覧が空でないときだけ置き換えます。

### Web サイトの新しい項目を表示するのに、アプリのアップデートは必要ですか?

アプリが実行時に API から一覧を読んでいるなら、必要ありません。新しい項目は、アプリが次に一覧を更新したときに出てきます。

### HTML のフォールバックは、いつ削除できますか?

すべてのサーバーが新しい項目を返すようになり、ページを必要とする古いバージョンのアプリが使われなくなったときです。この条件は、コードのコメントに残しておきましょう。

## 次のステップ

アプリ全体の作りは、[AI Video Editor by Subclip のアーキテクチャ](/blogs/build-video-editor-app-iphone-swiftui)をご覧ください。サーバー側は、[Coolify で Next.js アプリを自前の VPS にホストする方法](/blogs/host-nextjs-on-vps-with-coolify)が参考になります。ページをスクレイピングする代わりに、きれいな機械可読のコピーを用意するという同じ考え方が、[AI エージェント向けの llms.txt と Markdown ツイン](/blogs/llms-txt-and-markdown-twins-for-ai-agents)の背景にもあります。この記事のテンプレートは、[Subclip](subclip:inline-templates-feed) の iPhone アプリに入っているものです。
