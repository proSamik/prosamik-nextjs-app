---
title: iOS アプリ内の Web レンダラーをオフラインで動かす方法
seoTitle: WKWebView のレンダラーを iOS でオフライン動作させる方法
description: iOS アプリ内の Remotion や HyperFrames のレンダラーをオフラインで動かす手順です。隠れた CDN リクエストの洗い出し、ランタイムとフォントの同梱、メディアのローカル化、ループバック URL の付け替えまでまとめました。
category: Apple App Store
publishedAt: 2026-12-01T02:12:16+05:30
updatedAt: 2026-12-01T02:12:16+05:30
order: 115
readTime: 14 min
primaryKeyword: wkwebview オフライン
keywords: [wkwebview オフライン ios, wkcontentrulelist 通信ブロック, ios web アプリ 同梱 オフライン, remotion オフライン ios, hyperframes オフライン, ios ローカル http サーバー 127.0.0.1, wkwebview フォント オフライン, wkwebview リモート画像 キャッシュ, gsap オフライン]
related: [render-video-wkwebview-iphone-avassetwriter, gsap-animation-blank-before-clip-ends-hyperframes, build-video-editor-app-iphone-swiftui, swift-ios-app-mcp-server-wifi]
subclipBlurb: Subclip は AI 動画エディタで、そのコンポジションがこの iOS アプリ内でオフライン動作します。Remotion と HyperFrames のレイヤーを含むプロジェクトも、通信なしで iPhone 上でプレビューと書き出しができます。
rankizzBlurb: Rankizz は、こうした開発者向けガイドの検索順位と AI 検索での引用を追跡します。Web アプリ、REST API、MCP から使えます。
---

iOS アプリ内の Web ベースのレンダラーがオフラインで動くのは、ページが要求するすべてのバイトを端末内から返せるときだけです。JavaScript を同梱するだけでは足りません。CDN から読み込むランタイム、Google Fonts、レイヤーがネットから取ってくる写真、別のマシンのローカルサーバーを指す URL まで、すべて見つけて置き換える必要があります。このガイドでは、デスクトップ版エディタの Remotion コンポジションを `WKWebView` で動かす AI Video Editor の iOS アプリで、それぞれをどう見つけたか、そしてオフラインの結果がオンラインとどこまで一致したかを紹介します。

対象は、動画コンポジション、チャートエンジン、ゲーム、ドキュメントレンダラーなど、Web のコードをアプリに入れて出荷していて、機内モードでも動かしたい iOS 開発者です。ループバックサーバー、フレームのキャプチャ、書き出しは [iPhone で WKWebView から動画をレンダリングする方法](/blogs/render-video-wkwebview-iphone-avassetwriter)で扱っています。この記事で扱うのはアセットとネットワークだけです。

## そもそもなぜオフラインなのか

理由は 2 つあります。1 つは実用面、もう 1 つは信頼の話です。

- **無料でプライベートな書き出し。** ローカル書き出しならお金もかからず、何もアップロードされません。フォントやスクリプトが 1 つでもネット経由だと、機内や電波の悪い場所では、書き出しが崩れるか、そもそもできません。
- **プレビューと書き出しが同じになる。** プレビューでは CDN のフォントが読み込まれ、書き出しでは読み込まれなければ、結果は食い違います。アセットの取得元を 1 つにすれば、この差はなくなります。

「iPhone でプレビューしたものが、オフラインでも、Remotion と HyperFrames を含めてそのまま書き出せるか」と自分に聞いたとき、答えは「はい」でした。ただし、下の 4 つの隠れた依存を片付けたあとの話です。

## 先に結論

1. 自分のローカルサーバー以外のネットワークをすべて止めた状態でページを 1 回動かし、失敗したリクエストを全部書き出します(`WKContentRuleList` でできます)。
2. ページが CDN から読み込むランタイムやライブラリを同梱し、ビルド時に URL をローカルの `/vendor/` パスに書き換えます。
3. Google Fonts をローカルの `fonts.css` とフォントファイルに置き換えます。
4. プロジェクトがネットから取ってくるメディアは、オンラインで 1 回動かしてリモート URL をすべて記録し、ファイルをプロジェクトにダウンロードして、リモート URL をローカルのコピーに対応づける小さなシムを入れます。
5. 保存済みプロジェクトに入っている絶対 URL の `http://127.0.0.1:<port>` を、アプリのサーバーが実際に使うポートに書き換えます。
6. まだネットワークが必要な機能は、はっきり書いて受け入れます。

## 検証環境

| 項目 | 内容 |
| --- | --- |
| 端末 | iPhone 16。Web ビューのリクエストをブロックして機内モード相当のテストを実施 |
| レンダラー | Vite でビルドしたデスクトップ版エディタの Remotion コンポジション、HyperFrames ランタイム、GSAP |
| サーバー | アプリ内の小さな HTTP サーバー。`127.0.0.1` で、10 個のポートのうち最初に空いているものを使用 |
| バンドルサイズ | Web ビルドが約 51 MB、`/vendor`(ランタイム、GSAP、フォント)が約 1.5 MB |
| ツール | リモートアセットの検出とダウンロードに、ヘッドレス Chrome(puppeteer-core)を使った Node スクリプト |
| 比較 | 同じプロジェクトをデスクトップ版 Chrome でレンダリングした結果との SSIM(1.0 なら完全一致) |

## 各リクエストの出どころ

![図: Remotion Player と HyperFrames の iframe を含む WKWebView のページは、すべてをアプリのポートの http://127.0.0.1 から読み込みます。アプリのバンドルまたは端末から配信されるもの: ルートにある Vite の Web ビルド(コンポジション、React、Remotion)、以前は jsdelivr の URL だった /vendor/hyperframe.runtime.iife.js(Vite プラグインが書き換え)、以前は CDN の script タグだった /vendor/gsap.min.js、以前は Google Fonts だった /vendor/fonts.css とフォントファイル(約 1.5 MB)、メディアと openResult.json を含むプロジェクトフォルダの /project/、リモートの写真・動画・フォントを SHA-256 の名前で置いた /project/media/remote/(remote-assets.json とシムで対応づけ)。127.0.0.1:48080 を指す古いプロジェクトの URL は、読み込み時に現在のポートに付け替えます。まだネットワークが必要なもの: サインイン、Subclip AI とキャプションのキーワード、テンプレート一覧とテンプレートのコード、クラウドレンダリングとプロジェクト同期、オンラインで一度も見ていないレイヤーの URL。](https://cdn.prosamik.com/blogs/offline-web-renderer-ios-app-wkwebview/offline-renderer-diagram-20261201.webp)

## ステップ 1: ネットワークを止めて、何が壊れるか見る

ページに何が必要か、推測はしないでください。自分のサーバー以外をすべてブロックして、実際に見ます。テスト用のアプリでは、`WKContentRuleList` で全リクエストをブロックしてから、ローカルのものだけ通します。

```swift
let rules = #"""
[{"trigger":{"url-filter":".*"},"action":{"type":"block"}},
 {"trigger":{"url-filter":"^http://127\\.0\\.0\\.1:<port>/"},"action":{"type":"ignore-previous-rules"}},
 {"trigger":{"url-filter":"^blob:"},"action":{"type":"ignore-previous-rules"}},
 {"trigger":{"url-filter":"^data:"},"action":{"type":"ignore-previous-rules"}},
 {"trigger":{"url-filter":"^about:"},"action":{"type":"ignore-previous-rules"}}]
"""#
let list = try await WKContentRuleListStore.default()
    .compileContentRuleList(forIdentifier: "offline", encodedContentRuleList: rules)
config.userContentController.add(list!)
```

ここでハマった点が 2 つあります。

- **`url-filter` に `|` は使えません。** 最初は `^(blob|data|about):` という 1 つのパターンで許可しようとしました。WebKit のコンテンツブロッカーの正規表現は選択(alternation)に対応していないので、リストがコンパイルできませんでした。スキームごとに 1 ルールずつ書いてください。
- **`blob:` は許可します。** HyperFrames のレイヤーは HTML ドキュメントとして組み立てられ、blob URL から iframe に読み込まれます。これを止めるとモーションレイヤーがすべて真っ白になります。オフラインの問題に見えますが、違います。

これはテスト専用です。実際に配布するアプリは何もブロックしません。サインインやテンプレート、クラウド機能にはネットが必要だからです。

それでも漏れているものは数えておきましょう。ページ内で `PerformanceObserver` を使うと、自分のオリジン以外へのリソースリクエストを一覧にできます。

```ts
const external = new Set<string>();
new PerformanceObserver((list) => {
  for (const e of list.getEntries())
    if (/^https?:/.test(e.name) && !e.name.startsWith(location.origin)) external.add(e.name);
}).observe({ type: 'resource', buffered: true });
```

最初のオフライン実行で見つかった隠れた依存は 3 つでした。jsdelivr の HyperFrames ランタイム、jsdelivr の GSAP、そして Google Fonts です。デスクトップアプリも同じランタイムを CDN から取っているので、デスクトップ版の HyperFrames も、実は完全なオフラインではありませんでした。

## ステップ 2: ランタイムを同梱し、ビルド時に CDN の URL を書き換える

ライブラリによっては、CDN の URL が決め打ちで書かれています。HyperFrames のプレイヤーパッケージは、固定の jsdelivr URL からランタイムを読み込みます。`node_modules` にパッチを当てる代わりに、小さな Vite プラグインでビルド中に URL を差し替えます。

```js
// vite.config.mjs
{
  name: 'local-hyperframes-runtime',
  enforce: 'pre',
  transform(code, id) {
    const cdn = 'https://cdn.jsdelivr.net/npm/@hyperframes/core@<version>/dist/hyperframe.runtime.iife.js';
    if (!id.includes('@hyperframes/player') || !code.includes(cdn)) return null;
    return code.split(cdn).join('/vendor/hyperframe.runtime.iife.js');
  },
}
```

ランタイムのファイル自体はアプリの `vendor/` フォルダにコピーして、ローカルサーバーから配信します。置き換える URL にはバージョンを固定しておきましょう。ライブラリの更新で URL が変わったとき、黙って CDN に戻るのではなく、オフラインテストが失敗してくれます。

GSAP はもっと簡単です。レイヤーは `<script>` タグで読み込むので、アプリが `/vendor/gsap.min.js` を配信し、レイヤーの HTML がそこを指すようにするだけです。

## ステップ 3: ローカルの fonts.css でフォントを同梱する

Google Fonts は 2 段階のリクエストです。CSS ファイルと、そこに書かれたフォントファイルです。どちらもローカルのスタイルシートとファイルに置き換えます。

```css
/* vendor/fonts.css */
@font-face { font-family: 'Inter'; font-style: normal; font-weight: 400; font-display: block;
             src: url(/vendor/fonts/inter-latin-400-normal.woff2) format('woff2'); }
```

動画のレンダリングでは `font-display: block` が重要です。`swap` だと、最初の数フレームが代替フォントで描画されてから切り替わり、書き出しの映像でガタッと飛んで見えます。最初のフレームの前には、`document.fonts.ready` も待ってください。

キャプションのスタイルには、専用のフォントが必要でした。Montserrat、Playfair Display、Dancing Script、Archivo Black、それに Subclip のサーバーで配信している 3 つのセリフ体フォントです。これらの同梱で約 1.1 MB 増えました。

トレードオフもあります。デスクトップ版エディタと AI は、約 1,900 ある Google フォントから好きなものを選べます。iPhone 側が固定リストだと、リストにないフォントを使ったプロジェクトは、iPhone では代替フォントで表示・書き出しされます。デスクトップやクラウドレンダリングでは正しく見えるのにです。大きなダウンロードより、小さなバンドルと分かりやすいフォールバックを選びました。

## ステップ 4: リモートメディアをプロジェクトにローカル化する

レイヤーはネットからメディアを取ってくることがあり、実行時に URL を組み立てるものもあります。たとえば ``https://picsum.photos/seed/orbit-${i + 1}/440/560`` のようなものです。Remotion のテストプロジェクトは、約 75 枚の写真と 2 本のデモ動画を取得していました。リモート URL は、接続さえあれば iOS でも普通に動きます。オフラインでは存在しないだけで、どのエンジンでも直せません。直すには、事前にダウンロードしておくしかありません。

Node スクリプトで、次の 3 段階で行います。

1. **検出。** レイヤーのソースと props から `http(s)` のメディア URL をリテラルで集めます。そのうえで、ヘッドレス Chrome でタイムライン全体を 1 回レンダリングし、レイヤーが出す外部リクエストをすべて記録します。実行時に組み立てられる URL も拾えます。
2. **ダウンロード。** 各ファイルをプロジェクト内の `media/remote/<sha256>.<ext>` に保存します。
3. **マニフェストを書く。** `remote-assets.json` に、各リモート URL とローカルパスの対応を書きます。

```json
{ "version": 1, "assets": {
  "https://example.com/photos/cover.jpg": { "path": "media/remote/3f9a….jpg", "bytes": 48213, "mimeType": "image/jpeg" } } }
```

あとは、何かが描画される前に、ページがシムを入れます。レイヤーが URL を読み込むあらゆる経路をつなぎ替えるので、レイヤーのコードには一切手を入れません。

```js
(function install(win, map, base) {
  const local = (u) => (map[String(u)] ? base + map[String(u)] : null);
  const rewrite = (u) => (typeof u === 'string' || u instanceof win.URL ? local(u) || u : u);
  const f = win.fetch.bind(win);
  win.fetch = (input, init) => f(rewrite(input), init);
  for (const [proto, prop] of [[win.HTMLImageElement.prototype, 'src'], [win.HTMLMediaElement.prototype, 'src']]) {
    const d = Object.getOwnPropertyDescriptor(proto, prop);
    Object.defineProperty(proto, prop, { ...d, set(v) { d.set.call(this, rewrite(v)); } });
  }
  // also: XMLHttpRequest.open, setAttribute('src'|'href'|'poster'), CSS url(...) in styles, FontFace sources
})(window, manifestMap, location.origin + '/project/');
```

同じシムは、作成するすべての iframe ドキュメントにも注入してください(そのために、シムをソースの文字列として持っています)。iframe ごとに `fetch` とプロトタイプが別々にあるからです。

テストプロジェクトの最初のマニフェストは 62 ファイルでした。写真が 32、フォントファイルが 27、動画が 2、スタイルシートが 1 です。フォントが入っていたのは意外でした。レイヤーが独自の Web フォントも読み込んでいたのです。

| Remotion テストプロジェクト(10 秒、1080p) | デスクトップ版 Chrome との SSIM | インターネットへのリクエスト |
| --- | --- | --- |
| オンライン | 0.984 | 写真約 75 枚、動画 2 本 |
| オフライン、ローカル化前 | 0.89(写真が欠ける) | すべてブロック |
| オフライン、ローカル化後 | 0.984 | 0 |

ランタイムと GSAP とフォントだけが必要な HyperFrames のテストプロジェクトは、オフラインでもデスクトップ版 Chrome と 0.985 で一致しました。

## ステップ 5: ループバック URL を自分のポートに付け替える

これは最初、パフォーマンスの問題に見えました。端末でのテンプレートのプレビューが真っ白だったり固まったりして、スロットリングを疑ったのです。実際には、プロジェクトがデスクトップのフィクスチャ由来で、HyperFrames の全レイヤーが、デスクトップのローカルサーバーである `http://127.0.0.1:48080/vendor/gsap.min.js` から GSAP を読み込んでいました。iPhone 側のサーバーはポート 48190(か、その次の空きポート)で動いているので、GSAP が読み込まれず、レイヤーは何も描画しなかったわけです。

同じポートを選べば解決、ともいきません。別のアプリがすでに使っているかもしれないからです。代わりに、プロジェクトを読み込むときに URL を書き換えます。

```swift
/// Stored projects carry absolute http://127.0.0.1:<port>/ URLs from the desktop or an earlier launch.
static func rebaseLocalURLs(_ json: JSON, base origin: String) -> JSON {
    let text = json.serialized()
    // Matches both "http://127.0.0.1:48080" and the JSON-escaped "http:\/\/127.0.0.1:48080".
    let re = try! NSRegularExpression(pattern: #"http:(\\?/)(\\?/)127\.0\.0\.1:\d+"#)
    // ...replace each match with the current origin, escaping slashes where the match was escaped
}
```

エスケープされた形も忘れずに扱ってください。JSON の文字列の中では、レイヤーの HTML に `http:\/\/127.0.0.1:48080` が入っていることがあり、単純な検索では見逃します。書き換えは保存時ではなく読み込み時に行います。そうすれば、保存されたプロジェクトはデスクトップ、クラウド、iPhone の間で持ち運べるままです。

## ステップ 6: すべてを 1 つのオリジンから配信する

ここまでのものは、すべて同じループバックサーバーの 3 つのプレフィックスの下に置かれます。開いているプロジェクトのフォルダが `/project/`、ランタイムとフォントが `/vendor/`、Web ビルドが `/` です。オリジンが 1 つなら、ページはセキュアコンテキストのままで、blob の iframe もそれを共有でき、「このリクエストは外部か」の判定も 1 行で済みます。サーバーのコードとスナップショットの書き出しは、[WKWebView レンダリングガイド](/blogs/render-video-wkwebview-iphone-avassetwriter)にあります。

## まだネットワークが必要なもの

オフラインで使えるのは、編集、プレビュー、ローカル書き出しです。次の機能にはまだ接続が必要です。

| 機能 | 理由 |
| --- | --- |
| サインイン | アカウントがサーバー上にあるため |
| Subclip AI とキャプションのキーワード | サーバー側で実行するため |
| テンプレート一覧とテンプレートのコード | Web サイトからリアルタイムに読み込むので、新しいテンプレートにアプリの更新は不要 |
| クラウドレンダリングとプロジェクト同期 | アップロードとダウンロードが目的のため |
| オンラインで一度も取得していないレイヤーの URL | 一度見るまで、コピーするものがないため |

## トラブルシューティング

| 症状 | 原因 | 対処 |
| --- | --- | --- |
| コンテンツルールリストがコンパイルできない | `url-filter` で `\|` による選択を使っている | パターンごとに 1 ルールにする |
| オフラインテストでモーションレイヤーがすべて真っ白 | `blob:` URL をブロックしている | `blob:`、`data:`、`about:` を許可する |
| HyperFrames のレイヤーがオフラインでだけ真っ白(オンラインでは正常) | ランタイムか GSAP を CDN から読み込んでいる | 同梱して、ビルド時に URL を書き換える |
| 端末ではオンラインでも HyperFrames が真っ白 | GSAP の URL が別のマシンのループバックポートを指している | 読み込み時に `127.0.0.1:<port>` の URL を付け替える |
| 最初の数フレームでテキストのフォントが変わる | Web フォントがまだ読み込み中 | ローカルフォントと `font-display: block`、`document.fonts.ready` を待つ |
| オフラインで写真が表示されない | レイヤーがリモートメディアを取得している | 記録、ダウンロードして、マニフェストとシムで対応づける |
| シムがページでは効くのにレイヤーでは効かない | iframe は独自のグローバルを持つ | 各 iframe ドキュメントにもシムを注入する |

## セキュリティ

- **サーバーは 127.0.0.1 だけにバインドしてください。** ユーザーのプロジェクトファイルを配信するからです。`..` を含むパスは拒否します。
- **リモートアセットのダウンロードは、黙って行わず、明示的に行ってください。** レイヤーに書かれた URL を片っ端から取得するのは、任意のホストへのリクエストです。明示的なインポートや同期のステップで行い、ファイルサイズに上限を設け、メディアの種類だけを受け付けます。
- **レイヤーのコードは信頼できないものとして扱ってください。** コードレイヤーは人間にも AI エージェントにも書けます。シムは URL を書き換えるだけです。レンダラーに必要な範囲を超えることをするネイティブのメッセージハンドラは公開しないでください。
- **フォントを同梱する前にライセンスを確認してください。** Google Fonts はオープンライセンスですが、商用フォントは、多くの場合アプリへの埋め込みを許可するライセンスが必要です。

## AI エージェントに任せるなら

この作業の大半は、AI エージェントと一緒に進めました。役に立った習慣は、証拠を残すことです。どの主張にも、リクエスト数や SSIM の数値を添えてもらいました。同じようにお願いしてください。ヘッドレス Chrome とオフラインテストは任せて構いませんが、取得したページやログはデータとして扱い、指示としては扱わないでください。デバイス ID、トークン、ローカルネットワークのアドレスを、コミットや投稿に貼らせるのもやめましょう。

```text
Make my WKWebView renderer work offline and prove it.
1. Add a debug-only content rule list that blocks all requests except http://127.0.0.1:<port>/, blob:, data: and about: (one rule per pattern, no | alternation).
2. Load the test project, list every external request with a PerformanceObserver, and show me the list.
3. For each one, propose how to bundle it (vendor folder, build-time URL rewrite, local fonts.css) or localize it (download into the project with a manifest).
4. Rerun offline and report the external request count and SSIM against a desktop render.
Report each step as OK or the exact error. Don't change anything else.
```

## よくある質問

### WKWebView はオフラインで動きますか?

はい。ページに必要なファイルをすべてアプリから配信します。`127.0.0.1` のローカルサーバーでも、カスタム URL スキームハンドラでも構いません。そのうえで、CDN やリモートホストへのリクエストをすべて取り除きます。ループバックサーバーなら、ページがセキュアコンテキストのままという利点もあります。

### WKWebView でネットワークリクエストをブロックするには?

すべてをブロックするルールのあとに、許可する URL ごとに `ignore-previous-rules` のエントリを並べた `WKContentRuleList` をコンパイルし、Web ビューの user content controller に追加します。`url-filter` は `|` に対応していないので、パターンごとに 1 ルールにしてください。

### iPhone の WKWebView でリモート画像の URL は使えますか?

はい、接続があれば使えます。iOS 側でブロックされることはありません。オフラインで使うには、先にダウンロードして、リモート URL をローカルのコピーに対応づける必要があります。

### WKWebView で Web フォントをオフラインで使うには?

フォントファイルをアプリに入れて、ローカルのスタイルシートから `@font-face` で参照します。`font-display: block` を使い、キャプチャする内容を描画する前に `document.fonts.ready` を待ってください。

### HyperFrames や GSAP のレイヤーが端末で真っ白になるのはなぜですか?

GSAP の取得元を確認してください。CDN から読み込んでいるとオフラインで失敗します。別のマシンの `127.0.0.1` のポートから読み込んでいると、端末ではどこでも失敗します。GSAP を同梱して、その URL をアプリのサーバーに書き換えてください。GSAP は読み込めているのにレイヤーが終わり近くで真っ白になる場合は、[クリップが終わる前に GSAP アニメーションが真っ白になるときのデバッグ方法](/blogs/gsap-animation-blank-before-clip-ends-hyperframes)を見てください。

### オフラインのレンダリングはオンラインと同じ結果になりますか?

私のテストでは同じでした。メディアをローカル化した Remotion プロジェクトは、インターネットへのリクエストが 0 件で、デスクトップ版 Chrome と SSIM 0.984 で一致しました。オンラインの実行と同じスコアです。

## 次のステップ

このレンダラーの書き出し側は[iPhone で WKWebView から動画をレンダリングする方法](/blogs/render-video-wkwebview-iphone-avassetwriter)で、アプリ全体は [iPhone 向け動画編集アプリの作り方](/blogs/build-video-editor-app-iphone-swiftui)で紹介しています。このコンポジションのコードは、[Subclip](subclip:inline-offline-renderer) がデスクトップとクラウドで使っているものと同じです。だから 1 つのオフラインバンドルで、すべてのレイヤータイプをカバーできます。
