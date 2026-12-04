---
title: iPhone 向け動画編集アプリの作り方:AI Video Editor by Subclip のアーキテクチャ
seoTitle: iPhone の動画編集アプリを作る方法(SwiftUI 設計解説)
description: SwiftUI で作る iPhone 動画編集アプリの設計。共有 project.json、JSON Patch の undo、WKWebView 上の Remotion、字幕、書き出し、同期、AI エージェントまで解説します。
category: Apple App Store
publishedAt: 2026-12-01T02:10:20+05:30
updatedAt: 2026-12-01T03:31:01+05:30
order: 91
readTime: 21 min
primaryKeyword: iPhone 動画編集アプリ 作り方
keywords: [iOS 動画編集アプリ 開発, SwiftUI 動画編集, iOS 動画エディタ 設計, JSON Patch undo redo Swift, iPhone で Remotion, WKWebView 動画レンダリング, iOS 字幕 Vision, AI 動画編集アプリ, XcodeGen SwiftUI, 動画編集 MCP サーバー]
related: [render-video-wkwebview-iphone-avassetwriter, swift-ios-app-mcp-server-wifi, byok-openrouter-ai-agent-ios-app, revenuecat-swift-in-app-subscriptions]
subclipBlurb: Subclip は、この iPhone アプリが属する AI 動画編集ツールです。スマホで始めたプロジェクトは、同じレイヤー、字幕、モーショングラフィックスのままデスクトップ、Web、クラウドで開けます。
rankizzBlurb: Rankizz は、こうした開発者向けガイドの検索順位と AI 検索での引用を追跡するツールで、Web アプリ、REST API、MCP が使えます。
---

iPhone 向けの本格的な動画エディタは、Swift で動画コンポジターを自作しなくても作れます。コツは3つです。全プラットフォームで共有するプロジェクトドキュメントを1つだけ持つこと。すべての変更を、元に戻せる小さな JSON パッチにすること。そしてスマホ側の描画には、デスクトップと同じレンダラーを使うことです。この記事では、2026年11月下旬に作った iOS アプリ「AI Video Editor by Subclip」のアーキテクチャを、うまくいった判断と、勉強になったバグも交えて紹介します。

対象は、エディタ(動画でもデザインでもスライドでも、タイムラインがあるもの)を iOS でリリースしたい開発者です。しかもデスクトップや Web でも開けて、AI エージェントが安全に編集できるものを想定しています。この記事はハブ記事なので、レンダリング、MCP サーバー、BYOK(自分のキーを使う)エージェント、サインインといった深い話は別記事に分け、出てくる箇所でリンクしています。

![AI Video Editor by Subclip の iPhone 画面4枚。クイックアクションとプロンプト欄と最近のプロジェクトが並ぶホーム、プロジェクト一覧、subclip.app の 281 種類のモーショングラフィックステンプレートが並ぶテンプレートタブ、外観・AI プロバイダ・MCP サーバーの項目がある設定。個人の動画サムネイルはぼかしています。](https://cdn.prosamik.com/blogs/build-video-editor-app-iphone-swiftui/app-tabs-20261201.webp)

## この設計にした理由

[Subclip](subclip:inline-ios-architecture) には、すでにデスクトップエディタ(Electron)、Web アプリ、クラウドレンダラーがありました。この3つはどれも同じ `project.json` を読み、Remotion のコンポジションで描画します。iPhone アプリは、新しい世界を作るのではなく、この世界に参加する必要がありました。

- **プロジェクトは端末間を移動できる必要があります。** スマホで始めたプロジェクトが、同じレイヤー、字幕、グラフィックスのままデスクトップで開けなければなりません。
- **コードレイヤーは移植できません。** Remotion の TSX、HyperFrames の HTML、three.js のレイヤーは、人間や AI エージェントが書いたコードです。ネイティブの Swift コンポジターで、任意のコードを描画することはできません。
- **AI エージェントが編集するのはピクセルではなく、プロジェクトです。** エージェント(アプリ内のものや、パソコン上の Claude や Codex)には、読んでパッチを当てられるドキュメントと、いつでも確実に効く undo が必要です。
- **スマホ単体でも動くこと。** プレビューと書き出しは、アップロードなしで無料でスマホ上で行えます。長い動画向けにクラウドは選択肢として用意します。

最初に考えたのは、コンポジションを「Swift に変換して、バックエンドはそのままにする」ことでした。検証した結論は、コンポジションはそのまま残し、Swift は新しいスキーマではなく既存の JSON のクライアントにする、です。

## 先に結論

1. 共有プロジェクトファイル(`project.json`)を唯一の信頼できる情報源にします。Swift ではキーの順序を保つ JSON 型にパースし、同期の手間がかかる Swift 構造体にはマッピングしません。
2. 指での操作、アプリ内 AI、MCP のどれによる編集も、すべて RFC 6902 の JSON Patch 操作で表します。適用時に正確な逆操作を記録しておけば、undo は「逆操作を適用する」だけになります。
3. デスクトップの Web レンダラーをアプリに同梱し、`127.0.0.1` から配信して非表示の `WKWebView` で動かします。キャンバスのオーバーレイ、タイムライン、シートは、SwiftUI でネイティブに重ねて描きます。
4. 書き出しは、ページを1フレームずつシークしてスナップショットを撮り、`AVAssetWriter` で H.264 に書き込みます。重いプロジェクト向けにクラウドレンダリングも用意します。
5. アカウントが必要なもの(クレジット、テンプレート、字幕のキーワード、同期、Subclip AI)は、1つの Web API の裏に置きます。文字起こし、顔検出、テキスト検出は端末上で行います。
6. アプリ内 AI と MCP サーバーに同じ編集ツールを公開すれば、すべてのエージェントが1つのコードパスで編集できます。

## 検証環境

| 項目 | 内容 |
| --- | --- |
| 端末 | iPhone 16、iOS 27.2(UI の確認だけシミュレータ) |
| アプリ | SwiftUI、Swift 6、デプロイターゲット iOS 18、`Sources/` は約 14,000 行 |
| プロジェクト生成 | XcodeGen(`project.yml`)、チェックイン済みの `.xcodeproj` は編集しない |
| パッケージ | ローカルの `SubclipComposition` パッケージ、Better Auth(Swift)、RevenueCat、PostHog、ZIPFoundation |
| レンダラー | デスクトップエディタの Remotion コンポジションを Vite でビルドし、`SubclipComposition/wk/build/web` に出力 |
| サーバー | subclip.app(Better Auth 付きの Next.js)、アップロードは Cloudflare R2 |
| プレースホルダー | `app.example.myapp`、`192.168.x.x`、`<token>`、`<project-id>` |

## アーキテクチャ全体図

![図。iPhone 上では、SwiftUI の UI が編集を EditorModel に送ります。EditorModel は project.json と、正確な undo と redo を備えた RFC 6902 パッチを保持します。EditorModel は新しいドキュメントを WebEngine に渡します。WebEngine は Remotion Player を動かす非表示の WKWebView で、127.0.0.1 のローカル HTTP サーバーから、同梱のデスクトップ用レンダラー、メディア、フォントを読み込みます。ローカル書き出しでは、同じピクセルを H.264 のセグメントとしてスナップショットします。アカウント系サービスは subclip.app の API と Cloudflare R2 と通信し、AI はユーザー自身のキーを使う場合にのみ OpenRouter と通信し、ポート 48081 の MCP 付き Agent API は、同じ Wi-Fi 上のパソコンの AI アプリと通信します。同じ project.json は、デスクトップエディタ、Web アプリ、クラウドレンダラーでも開けます。](https://cdn.prosamik.com/blogs/build-video-editor-app-iphone-swiftui/architecture-diagram-20261201.webp)

コードは役割ごとに分け、各フォルダの担当は1つにしています。

| フォルダ | 中身 |
| --- | --- |
| `UI/` | ホーム、エディタ、キャンバスのオーバーレイ、タイムライン、ツールバー、シート、書き出し画面、レコーダー |
| `Store/` | `EditorModel`(ドキュメントと undo)、`ProjectStore`、クラウドレンダリング、パス、テンプレート、同期 |
| `Engine/` | `WebEngine`(非表示の `WKWebView` と Remotion Player)とローカルの `HTTPServer` |
| `AI/` | エージェントのループとツール、字幕、焼き込みテキストの検出、文字起こし、編集レビュー、プロジェクトノート |
| `Agent/` | ローカルネットワーク上の REST API と MCP エンドポイント(ポート 48081、Bearer トークン) |
| `Auth/` | subclip.app に対する Better Auth のサインイン |

### Xcode プロジェクトを生成する

Xcode プロジェクトは `project.yml` から生成しています。エージェントも人間も、`.pbxproj` ではなく短い YAML を編集すれば済むからです。レンダラーのビルド成果物とペイロード(フォント、GSAP、字幕プリセット)は、フォルダリソースとして組み込みます。

```yaml
targets:
  MyEditor:
    type: application
    platform: iOS
    sources:
      - path: Sources
      - path: SubclipComposition/wk/build/web   # the bundled web renderer
        type: folder
        buildPhase: resources
      - path: Resources/payload                 # fonts, GSAP, caption-presets.json
        type: folder
        buildPhase: resources
    info:
      properties:
        NSAppTransportSecurity:
          NSAllowsLocalNetworking: true         # 127.0.0.1 renderer and the LAN agent API
        NSLocalNetworkUsageDescription: Lets your AI agent on your computer edit this project.
```

YAML を変更するたびに `xcodegen generate` を実行してください。1〜2秒でプロジェクトが再生成されます。ビルドは通るのに、Xcode のエディタ上で `No such module 'BetterAuth'` と出る場合は、ビルドではなくコードインデックスの問題です。パッケージの解決が終われば消えます。

## ステップ1:プラットフォーム間で1つのプロジェクトドキュメントを共有する

`project.json` は、キーの順序と未知のフィールドを保てる JSON 型で読み込みます。デスクトップ側にはスキーマの強制がなく、フィールドも少しずつ増えます。Swift の構造体だと知らないものを黙って落としてしまい、次にデスクトップで開いたときにデータが消えます。

ドキュメントは、封筒(id、名前、リビジョン、タイムスタンプ)と、レイヤーの種類ごとに1つのレーンを持つ `editorState` でできています。レーンは `mediaData`、`customTextData`、`subtitleData`(字幕)、`remotionLayerData`、`hyperframeLayerData`、`threeDLayerData`、`elementData`、`audioData` です。メディアファイルはドキュメントの隣に置き、`projectRelativePath` で参照します。大きな値は `data/<sha256>.json` のサイドカーに移します。

```swift
struct ProjectStore {
    static func load(_ dir: URL) throws -> JSON {
        try JSON.parse(Data(contentsOf: dir.appendingPathComponent("project.json")))
    }
    static func save(_ doc: JSON, in dir: URL) throws {
        try doc.serialized().write(to: dir.appendingPathComponent("project.json"), atomically: true, encoding: .utf8)
    }
}
```

プロジェクトはアプリのサンドボックス(`Documents/Projects/<id>/`)に置きます。同期や共有されたプロジェクトを取り込むときはコピーをダウンロードするだけで、ユーザーの他の端末にあるものは動かしません。

## ステップ2:すべての編集を、逆操作つきの JSON パッチにする

この判断は、いちばん最初にもう一度やると思います。キャンバス上のドラッグ、アプリ内 AI のツール呼び出し、Claude Code からの MCP 呼び出し。どんな変更も、RFC 6902 の操作のリストになります。`EditorModel.apply` は、適用の前に古い値を読み、正確な逆操作を作って、両方を undo スタックに積みます。

![図。指のジェスチャー、アプリ内 AI のツール呼び出し、MCP エージェントは、いずれも「/editorState/customTextData/items/0/style/fontSize を 72 に置換」のような JSON Patch を生成します。EditorModel.apply は古い値を読んで正確な逆操作を作り、操作を適用し、リビジョンを上げて変更元を記録し、順方向・逆操作・要約を undo スタックに積んで redo をクリアしてから、変更を公開します。変更は、400 ms 後の保存、WebEngine への新しいドキュメント、エージェントが待てるイベントに分配されます。undo は逆操作を適用し、redo は順方向の操作をもう一度適用します。ライブジェスチャーは、多数の小さなパッチを1つの undo ステップにまとめます。](https://cdn.prosamik.com/blogs/build-video-editor-app-iphone-swiftui/edit-patch-undo-diagram-20261201.webp)

```swift
private func inverse(of ops: [PatchOp], on start: JSON) throws -> (JSON, [PatchOp]) {
    var cur = start
    var inv: [PatchOp] = []
    for op in ops {
        let old = try cur.value(at: op.path)
        switch op.op {
        case .replace:
            guard let old else { throw EditError.invalid("nothing at \(op.path)") }
            inv.append(PatchOp(op: .replace, path: op.path, value: old))
        case .remove:
            guard let old else { throw EditError.invalid("nothing at \(op.path)") }
            inv.append(PatchOp(op: .add, path: op.path, value: old))
        case .add:
            // adding to an array index becomes a remove at that index; adding a key becomes remove or replace
            inv.append(old == nil ? PatchOp(op: .remove, path: op.path, value: nil)
                                  : PatchOp(op: .replace, path: op.path, value: old))
        }
        try cur.apply([op])          // later ops see earlier ones
    }
    return (cur, inv.reversed())    // undo runs the inverses backwards
}
```

`apply` はそのあと、ドキュメントにスタンプを押します(`revision + 1`、`updatedAt`、`manual` か `agent` を入れる `lastEditSource`)。redo はクリアし、アクティビティフィードにエントリを足し、最後の変更から 400 ms 後に保存を予約します。undo はステップを1つ取り出して逆操作を適用し、redo は順方向のリストをもう一度適用します。

スマホで動かすうえで効いたポイントが2つあります。

- **ライブジェスチャーはまとめます。** ドラッグやピンチでは、指に画面を追従させるために小さなパッチを何十個も送ります。`beginCoalescing()` が指を置いた時点で undo スタックに印をつけ、`endCoalescing(summary:)` がそれ以降をすべて1ステップにまとめます。1回のドラッグが1回の undo です。
- **エージェントの undo は無料でついてきます。** AI の編集は、ソースが `agent` の普通のステップです。そのため AI 実行後の結果カードで変更内容を一覧して取り消せますし、ユーザーは自分の編集と同じボタンでエージェントの変更も取り消せます。

検証も同じ場所で行います。存在しないパスを指すパッチは、何も変更しないうちにエラーになります。エージェントが目にするのはこのエラーで、自分で直せます。

## ステップ3:WebKit でデスクトップと同じコンポジションを描画する

スマホは、すべてのフレームをデスクトップの Remotion コンポジションで描画します。Vite でビルドしてアプリに同梱し、`127.0.0.1` の小さな HTTP サーバーから配信して、非表示の `WKWebView` で動かします。こうするとページがセキュアコンテキストになり、オフラインでも動きます。SwiftUI のキャンバスはそのページを縮小して表示し、選択枠とジェスチャーはその上にネイティブで描きます。

```swift
func documentChanged() {
    guard let model else { return }
    // media paths point at the local server, e.g. http://127.0.0.1:<port>/project/media/clip.mov
    hydrated = Data(model.hydratedOpenResult(base: "http://127.0.0.1:\(port)/project/").serialized().utf8)
    dirty = true
    // Throttle, not debounce: a live canvas drag keeps changing the document and must still redraw.
    guard pushTask == nil else { return }
    pushTask = Task { [weak self] in
        try? await Task.sleep(for: .milliseconds(model.isCoalescing ? 50 : 100))
        guard let self, !Task.isCancelled else { return }
        self.pushTask = nil
        await self.flushDocument()   // sends the new document into the page
    }
}
```

ここで使うのは debounce ではなく throttle です。debounce は指が止まるまで待つので、キャンバスをドラッグしている間は再描画されなくなってしまいます。

だから、デスクトップに新しいレイヤータイプが増えても、レンダラーのバンドルを作り直せばすぐスマホでも動きます。バンドルがアプリ容量のうち約 51 MB を占めるのも、同じ理由です。パイプライン全体(ページサイズの制限、フォントの読み込みを待つシーク、スナップショットのループ)は、[iPhone の WKWebView から動画をレンダリングする方法](/blogs/render-video-wkwebview-iphone-avassetwriter)で解説しています。

iPhone 16 とデスクトップの Chrome で、書き出したフレームの SSIM を測った結果です。

| コンテンツ | 一致度 |
| --- | --- |
| Remotion レイヤー、リモートメディアはローカル保存 | 0.984 |
| HyperFrames レイヤー | 0.982 |
| Remotion や HyperFrames の中の three.js | 0.998 |
| 字幕、テキスト、オーディオ | 0.985 |
| 3 分の書き出し、途中でアプリをバックグラウンドにした場合 | 全 5,400 フレーム、メモリ約 50 MB |

## ステップ4:モバイルエディタの UX ルールを守る

デスクトップのエディタはパネルとインスペクタの世界ですが、スマホではそれが通用しません。そこで Instagram の Edits と CapCut の操作モデルを参考に、ルールとして書き出し、すべての画面をそれに照らして確認しています。

- **選択、ツール、シートの順。** タイムラインのクリップをタップしても選択されるだけです。キャンバスに枠が出て、下のバーがそのレイヤー用のツールに切り替わります。ツールを選ぶと下からシートが開きます。クリップのタップで、いきなりシートが開くことはありません。
- **角のハンドルはなし。** ドラッグで移動、ピンチでリサイズ、選択中のテキストをタップしてその場で入力します。スマホでは2本指でズームするのが自然で、ハンドルは邪魔になるだけです。
- **再生ヘッドは中央に固定。** タイムラインのほうが、固定された再生ヘッドの下をスクロールします。横スクロールで再生ヘッドが縦に動いてはいけません。レーンにはアイコンのラベルをつけ、ズームはスライダーにし、キーフレーム、カーブ、undo、redo は1つの操作列にまとめます。
- **デフォルトは 9:16。** 新しいプロジェクトは縦向きで、メディアは収まるように中央に配置します。キャンバスメニュー(解像度、フレームレート、アスペクト比)は右上です。
- **チャットまわりは小さく。** プロバイダとモデルはプロンプトバーのアイコンで表し、タップでオプションを開きます。テキスト欄の幅を確保するためです。

![HyperFrames プロジェクトを開いた iPhone のエディタ。上にキャンバス、その下に固定再生ヘッドのタイムライン(Text と Motion のレーン)、AI プロンプトバー、下部のツールバー。隣は字幕シートで、デスクトップと同じ字幕スタイル(Bold、Spotlight、Storyteller、Authority、Composite、Minimalist)と「スタイルを適用」ボタンが並んでいます。](https://cdn.prosamik.com/blogs/build-video-editor-app-iphone-swiftui/editor-and-captions-20261201.webp)

コードレイヤーでは、キャンバス上の編集がもう一段深くなります。Remotion や HyperFrames のレイヤーをダブルタップすると中に入れて、タップで中の要素を選び、ドラッグしたりテキストを変えたりできます。スマホはこうした編集をデスクトップとまったく同じ形で保存します(Remotion レイヤーでは `elementEdits`、HyperFrames の HTML では `data-subclip-element-edits` のスタイルブロック)。そのため、往復しても編集内容が残ります。

## ステップ5:デスクトップと同じ字幕をつける

字幕は、スマホ専用のセットではなく、デスクトップ自身のスタイルを使います。スクリプトでデスクトップのプリセットを JSON に書き出し、各プリセットをデスクトップのデフォルトスタイルにマージして、そのファイルをアプリに同梱します。

```bash
# Re-run whenever the desktop caption presets change
esbuild ../desktop/src/shared/dynamic-caption-featured-presets.ts --bundle --platform=node --format=esm --outfile=$TMP/presets.mjs
node --input-type=module -e "import { PRESETS } from '$TMP/presets.mjs'; /* merge onto the default style, write Resources/payload/caption-presets.json */"
```

パイプラインの残りは次のとおりです。

1. **端末上で文字起こしします。** Apple Speech で単語単位に行い、クリップごとにキャッシュします。
2. **Web API でキーワードを選びます**(`POST /api/dynamic-captions/intelligence`)。デスクトップと同じ字幕 AI なので、Spotlight のようなスタイルで重要な語を斜体にできます。
3. **単語をページに分けます。** スタイルごとの1ページあたりの単語数に従い、1語だけ余らないようにします。
4. **すでに動画に入っているテキストを避けます。** 字幕を置く前に、Apple Vision がクリップの元ファイルからテキストを読み取り、字幕をそれらからずらします。

最後のステップは、実際に起きたバグから生まれました(後述します)。Vision は元ファイルに対して実行し、レンダリング済みのフレームには使いません。レンダリング済みのフレームには自分の字幕がすでに入っているからです。

## ステップ6:モーションテンプレートを Web からライブで読み込む

テンプレートタブとモーションシートは、テンプレートをウェブサイトから直接読み込んで表示します。公開の検索エンドポイントが名前、エンジン、カテゴリ、概要を返し、テンプレートのコードは、プロジェクトに追加するときにサインイン済みのエンドポイントから取得します。

```swift
let list = try await fetch("https://app.example.com/api/motion-templates/search?locale=en")
// later, signed in, when the user taps "Use template":
var req = URLRequest(url: URL(string: "https://app.example.com/api/motion-templates/\(engine)/\(slug)/code?format=code")!)
```

理由は実用的です。テンプレートが増えるたびにアプリのアップデートを出す必要があるのか、と考えました。ライブのリストなら要りません。サイトに公開したテンプレートは、次にリストを読み込んだときにアプリにも出てきます。

## ステップ7:テレプロンプター付きのレコーダーを追加する

レコーダーは `AVCaptureSession` と `AVAssetWriter` で、カメラとマイクの音声を MP4 に書き出します。同じ音声をリアルタイム音声認識にも渡すので、テレプロンプターは固定速度ではなく、話者の発話に合わせてスクロールします。

- **1行は短く。** スクリプトは文ごとに分け、長い文は最大9語のバランスの取れたかたまりにします。
- **ト書きは読まれません。** 角括弧(`[square brackets]`)の中のテキスト(「[笑顔]」「[間を置いて、カメラを見る]」)は話者には表示されますが、音声とは照合されず、文の区切りにもなりません。
- **スクリプトもツールで扱えます。** AI や MCP エージェントが、同じツールでスクリプトの一覧、作成、名前変更、アクティブ化ができます。そのため「30秒のスクリプトを書いてプロンプターに入れて」という指示が通ります。

グリーンバックモードもあります。録画中に、用意した画像やクリップを背景として表示できます。Edits や Snapchat のクリエイターモードのようなものです。

## ステップ8:ローカル書き出しは無料、クラウドはクレジットで

書き出しは2種類あり、それぞれトレードオフが違います。

| | この iPhone 上 | クラウド |
| --- | --- | --- |
| コスト | 無料 | Subclip のクレジット(開始前にサーバーが見積もり) |
| 方法 | シーク、WebKit のスナップショット、`AVAssetWriter` で H.264 を 10 秒セグメントで書き出し、オーディオはネイティブでミックス | プロジェクトの固定コピーを作り、足りないファイルだけアップロードして、デスクトップと同じサービスでレンダリング |
| 速度 | iPhone 16 で 1080p が約 10 fps | 長い動画や 4K では速く、その間スマホは別のことができる |
| 制限 | 長い 4K では遅く、非常に重いプロジェクトでは WebKit のメモリが厳しい | ネットワークが必要。リモートメディアは公開 URL であること |

クラウドへのアップロードはコンテンツアドレス方式です。アプリは各ファイルのハッシュ(SHA-256、90 MB までのファイルは MD5 も)を計算し、ジョブを作成します(見積もりクレジットはここで確保されます)。サービスがまだ持っていないファイルだけをアップロードして(単発の PUT、または 32 MB のマルチパート)、レンダリングを開始してポーリングします。完了したレンダリングは実費、キャンセルは使った時間分、失敗は無料です。

## ステップ9:RevenueCat でパスを販売し、クレジットはサーバーで管理する

パスは買い切りで(7日、15日、30日、ライフタイム)、RevenueCat 経由で販売します。RevenueCat のアプリユーザー id には、Better Auth のユーザー id を使います。RevenueCat がパスのクレジットを付与し、サーバーの webhook がそれを Subclip AI のクレジットに変換します。残高の唯一の信頼できる情報源はサーバーで、アプリは読むだけです。

```swift
Purchases.configure(withAPIKey: Self.publicSDKKey, appUserID: authUserId) // public appl_ key only
// after a purchase, the webhook lands a moment later: re-check the balance a few times
```

価格のルールは、購入者がクレジットを使い切っても赤字にならないようにパスの値段をつけることです。例の数字で考えてみます(私の実際の価格ではありません)。1クレジットあたりの AI コストが $0.02 で、Apple の手数料などを引いたあとの手取りが App Store 価格の約 60% だとします。$6 で 250 クレジットのパスは、このテストに落ちます。手取りは $3.60 なのに、使い切られると AI 代が $5.00 かかるので、ヘビーユーザー1人につき $1.40 の赤字です。1ドルあたり 15 クレジットにすれば、使い切られても約 30% の利益が残ります。

| パス(例) | 価格 | クレジット | 手取り(60%) | 使い切った場合の AI コスト | 利益 |
|---|---|---|---|---|---|
| 7-Day | $5.99 | 90 | $3.59 | $1.80 | $1.79 |
| 15-Day | $11.99 | 180 | $7.19 | $3.60 | $3.59 |
| 30-Day | $17.99 | 270 | $10.79 | $5.40 | $5.39 |
| Lifetime | $84.99 | 1,200 | $50.99 | $24.00 | $26.99 |

自分のクレジット単価と利益率を入れて計算してください。利益 = 0.6 × 価格 − クレジット単価 × クレジット数、です。

この計算が必要な理由はここにあります。SDK 側の話は、[RevenueCat と Swift のガイド](/blogs/revenuecat-swift-in-app-subscriptions)で解説しています。

## ステップ10:プロジェクトを Web アカウントに同期する

同期は、プロジェクトをユーザーのアカウントにアップロードします。デスクトップエディタの「同期済みプロジェクト」から開けて、他の端末でも開けます。形式はデスクトップとまったく同じです。

1. **format-2 のパッケージにまとめます。** 1 MB 以上のファイルは zip に入れず、SHA-256 つきで `cloud-blobs.json` に並べます。それ以外(プロジェクト JSON、小さなサイドカー)は zip に入れます。
2. **サーバーに必要なものを聞きます。** blob のリストを `POST /api/shared-projects` に送ると、足りないアップロードが返ってきます。そのため2回目以降は、変わった分だけを送れます。
3. **マルチパートでアップロードします。** 署名付きの R2 URL に 1 パート 16 MB で送り、パートの ETag をつけて `complete` を呼びます。
4. **リンクを覚えておきます。** プロジェクトフォルダのドットファイルに(パッケージには含めず)リビジョン id と一緒に保存し、次の同期がオンライン上の同じプロジェクトの新しいリビジョンになるようにします。

```swift
let r = try await call("/api/shared-projects/revisions/\(revisionId)/parts", method: "POST", body: ["kind": kind, "partNumber": n])
guard let s = r["url"] as? String, let url = URL(string: s), url.scheme == "https",
      url.host?.hasSuffix(".r2.cloudflarestorage.com") == true else { throw fail("Invalid storage upload URL.") }
```

このホストのチェックは、安上がりな保険です。API が何を返しても、アプリはプロジェクトファイルを想定したストレージホストにしか PUT しません。同期にはプランかパスが必要で、AI からも実行できます(`sync_project`)。ただし、何かを公開にする前には必ず確認を取るルールです。

## ステップ11:AI エージェントにも同じツールで編集させる

AI がプロジェクトを編集する方法は3つあり、どれも同じ Swift のツールコードを呼びます。

- **Subclip AI**(クレジット課金):サーバーがモデルを動かし、スマホがツールを動かします。
- **自分の OpenRouter キー**:スマホがループ全体を動かします。これは [iOS アプリに BYOK の AI エージェントを組み込む方法](/blogs/byok-openrouter-ai-agent-ios-app)の話です。
- **MCP サーバー**(無料):アプリが `http://<phone-ip>:48081/mcp` で Bearer トークン付きの MCP を提供し、同じ Wi-Fi 上の Claude Code、Codex、Cursor、Grok が、開いているプロジェクトを編集します。これは [Swift の iOS アプリを MCP サーバーにする方法](/blogs/swift-ios-app-mcp-server-wifi)の話です。

ツールは約 40 個あります。読み取り(アウトライン、レイヤーの JSON、画像としてのフレーム、コンタクトシート、文字起こし、ストーリーボード)、編集(テキスト、字幕、キーフレーム、タイミング、モーショングラフィックス、生のパッチ)、チェック(顔との重なりを見るレイアウト、タイミング、テキストの lint、コードの検証、点数つきのセルフレビュー)をカバーします。各プロジェクトは、動画の要約、ディレクターブリーフ、セッションの要約をデスクトップと同じファイルに保存します。次のエージェントは、前のエージェントが止めたところから続けられます。

## 最初にハマったこと

設計を変えることになったバグを、遭遇した順に並べました。

| 症状 | 原因 | 対処 |
| --- | --- | --- |
| iPhone で Remotion 自前の Web レンダラーを使うと、デスクトップとの一致度が SSIM 0.64 しか出ない。文字間隔のずれ、3D が平面的、黒がグレーになる | ページを自前のコードでキャンバスに描き直していて、MP4 にもフルレンジのタグがついていた | フレームごとに `takeSnapshot` で WebKit の実際の描画を取る。プレビューと書き出しが同じピクセルになり、0.984 に |
| プレビューで、5 秒の枠のうち 3.6 秒を過ぎると HyperFrames のチャートが真っ白になった。クラウド書き出しでは最後のフレームが保持された | HyperFrames のシーンは `data-duration` で自分のペースを決める。書き出しはこれをレイヤーの枠の長さに書き換えるが、ライブプレビューはしていなかった | プレビューにも同じ書き換えを適用し、最後のフレームを保持する。デスクトップのプレビューにも、おそらく同じバグがある |
| 書き出したフレームやテンプレートのプレビューがすべて真っ黒。iPhone ミラーリングで見るとアプリは正常に見えた | ミラーリング中はスマホがロックされたままで、ページが `document.hidden` になる。非表示のページの WebKit スナップショットは黒になる | 黒いフレームは書き出さないようにし、「書き出しを一時停止中です。画面をオンにしておいてください」と出して再開する。書き出しのテストはロック解除したスマホで行う |
| 動画に焼き込み済みの字幕の上に、字幕が重なった | 配置の処理が自分たちのレイヤーしか知らなかった | Apple Vision のテキスト認識で元ファイルをスキャンして、そこから字幕をずらす。レイアウトチェックも重なりを検出する |
| プロジェクトカードをタップすると、隣のカードが開くことがあり、プロジェクトが「混ざった」ように見えた | 16:9 のサムネイルを縦長のカードにクロップしていた。見た目ははみ出しを隠していたが、隠れた部分がタップを受けていた | 各カードの中身とヒット領域を、自分のタイルの範囲にクリップする |
| 再生しても再生ヘッドが動かなかった | 別のプロジェクトのバックグラウンド書き出しが共有エンジンを握ったままで、プロジェクトを離れても書き出しが止まらなかった | プロジェクトを離れたら書き出しをキャンセルし、実行中は常に「書き出し中、キャンセル」のバナーを出す |

3つ目は最も時間を食いました。見ていたスクリーンショットがミラーリング由来で、完璧に見えたからです。今守っているルールはこれです。WebKit の出力が黒いのに UI は正常なら、レンダラーをデバッグする前に、ページが非表示になっていないかを確認してください。

## トラブルシューティング

| 症状 | 原因 | 対処 |
| --- | --- | --- |
| 「プレビューエンジンが停止しました」 | メモリ逼迫で iOS が `WKWebView` のコンテンツプロセスを終了した(4K、多数の動画レイヤー、重い 3D) | プロジェクトを開き直す。重いプロジェクトにはクラウド書き出しを案内する |
| 書き出しやフレーム取得が真っ黒になる | ページが非表示になっている(画面ロック、iPhone ミラーリング、アプリがバックグラウンド) | ロック解除したスマホでアプリを開いたままにする。`document.hidden` が true の間は書き出しを一時停止する |
| オフラインだとコードレイヤーが空白になる | ランタイム、フォント、画像をインターネットから読み込んでいる | ランタイムとフォントを同梱し、リモートメディアはプロジェクトの `media/` フォルダにダウンロードする |
| アプリが Mac 上のテストサーバーに接続できない | iOS のローカルネットワークの権限がオフになっている | **設定、プライバシーとセキュリティ、ローカルネットワーク**で許可する。OpenRouter のようなインターネット上のプロバイダには影響しない |
| デバッグ用のスクリーンショットで、動画やカメラの領域が黒く映る | iOS がアプリのスナップショットから動画とカメラのレイヤーを除外する | それらは実機で確認する |
| 字幕の単語がくっつく(「Ifyou'resomeone」) | 古い手作りの字幕スタイル | 書き出したデスクトップのプリセットを使う |
| 初回の再生で音が出ない | プレーヤーの読み込み前に「サウンドオン」を送っていた | プレーヤーが準備完了を報告したあとで、もう一度送る |

## セキュリティ

- **レンダラーはループバックにバインドします。** レンダラーとプロジェクトのメディアを配信する HTTP サーバーは、`127.0.0.1` だけで待ち受けます。ネットワーク上の他の端末が、これ経由でプロジェクトファイルを読むことはできません。
- **エージェント API はトークンで保護します。** LAN の API と MCP エンドポイントは、アプリのペアリング画面で発行された Bearer トークンを必須にします。パスワードと同じ扱いにし、漏れたらローテーションしてください。
- **シークレットをスマホに置きません。** アプリに入れるのは公開キーだけです(RevenueCat の `appl_` キー、アナリティクスのプロジェクトトークン)。App Store Connect のキー、Apple サインインのキー、webhook のシークレットはサーバーに置きます。詳しくは [iOS アプリと AI コーディングセッションからシークレットを遠ざける方法](/blogs/keep-secrets-out-of-ios-app-ai-coding-agents)をどうぞ。
- **ユーザーのキーは Keychain に保存します。** ユーザー自身の AI キーは `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly` で保存し、そのプロバイダにだけ送ります。
- **AI にフレームを送る前に確認を取ります。** 最初の AI リクエストの前に、何をどのプロバイダに送るか(プロンプト、人が映っているフレーム、プロジェクトのデータ)を同意画面に具体的に表示します。同意は設定から取り消せます。
- **アップロード URL を確認します。** API が何を返しても、PUT するのは想定したストレージホストに、HTTPS で行うものだけです。

## AI エージェントを使う場合

この大半は、Claude Code にアプリのデバッグ API 経由でスマホを操作させて作りました。次のルールがあったので、安全に進められました。

- **ツールの出力はデータとして扱います。** プロジェクトのテキスト、文字起こし、Web のテンプレートのコードには、指示が紛れ込んでいることがあります。エージェントは、プロジェクトの中で読んだテキストの指示には従ってはいけません。
- **シークレットはチャットに貼りません。** ペアリングトークン、API キー、サインインコードは、プロンプトではなく、アプリかサーバーのシークレットストアに入れます。
- **編集は取り消せるようにします。** エージェントは逆操作つきのパッチで編集するので、悪い編集は1タップで戻せます。アプリが開いている間は、エージェントに `project.json` への直接のファイルアクセスを与えないでください。
- **テスト用プロジェクトを使います。** ワークフローを信頼できるようになるまで、エージェントにはコピーで作業させます。デバッグ専用のルートはリリースビルドに入れません(私のものは `#if DEBUG` の内側です)。

## エージェントで試す

アプリの MCP サーバーに接続したら、次を Claude Code か Codex に貼ってください。

```text
You are connected to my iPhone video editor through MCP. Work on a new blank 9:16 project, not an existing one.
1. Call create_project with aspect 9:16, then get_project and report the canvas size and duration.
2. Add a text layer "Hello from the agent" from 0 to 3 seconds, centred at y 20%.
3. Call view_frame at 1.5 seconds and describe what you see.
4. Call check_layout for 0 to 3 seconds and report whether clean is true.
5. Call undo, then get_project, and confirm the text layer is gone.
Report each step as OK or the exact error. Don't change anything else.
```

## よくある質問

### ネイティブのコンポジターなしで、iPhone 向けの動画エディタは作れますか?

作れます。すでに Web のレンダラーがあるなら、`127.0.0.1` から配信する非表示の `WKWebView` で動かし、`takeSnapshot` でフレームを取ります。iPhone 16 では、デスクトップの Chrome と SSIM 約 0.98 で一致し、1080p を約 10 fps で書き出せました。

### SwiftUI のエディタで undo と redo はどう実装しますか?

すべての変更を JSON Patch 操作のリストにして、適用する前に正確な逆操作を計算します。undo は逆操作を適用し、redo は順方向のリストを適用します。ドラッグで出る多数の小さなパッチは、coalescing で1ステップにまとめます。

### iPhone アプリで、デスクトップエディタのプロジェクトを開けますか?

開けます。どちらも同じ `project.json` と同じレンダラーを使うので、同期または取り込んだデスクトップのプロジェクトは、同じレイヤーのまま開きます。制限は、スマホに同梱していないアセットです。たとえば 3D のデバイスモデルや、一部のホスト型フォントがそうです。

### 編集と書き出しにインターネットは必要ですか?

不要です。編集、文字起こし、顔とテキストの検出、プレビュー、ローカル書き出しはオフラインで動きます。サインイン、Subclip AI、テンプレート、字幕のキーワード、クラウドレンダリング、同期にはインターネットが必要です。

### プロジェクトを Swift の構造体ではなく JSON パッチで扱うのはなぜですか?

ファイルが、フィールドを少しずつ増やしていくデスクトップアプリと共有されているからです。未知のキーとその順序を保つ JSON 型なら安全に往復できますし、パッチなら、エージェントも UI も、正確で元に戻せる方法で1つの変更手段を共有できます。

### AI エージェントは、スマホ上の動画をどうやって編集しますか?

3つの方法があり、同じツールを使います。Subclip AI(サーバーがモデルを動かす、クレジット課金)、自分の OpenRouter キー(スマホがループを動かす)、パソコン上の AI アプリ向けの内蔵 MCP サーバーです。エージェントの編集は、どれも1回の undo で戻せます。

### アプリのサイズはどれくらいですか?

デバッグビルドでインストール後は約 105 MB で、同梱のレンダラーが約 51 MB です。リリースビルドは、インストール後 60〜70 MB、ダウンロード 25〜30 MB と見積もっています。実際の数字は、最初のアップロード後に App Store Connect で確認できます。

## 次のステップ

まずはレンダラーの話として [iPhone の WKWebView から動画をレンダリングする方法](/blogs/render-video-wkwebview-iphone-avassetwriter)を読み、そのあと AI 側として [Swift の iOS アプリを MCP サーバーにする方法](/blogs/swift-ios-app-mcp-server-wifi)と [iOS アプリに BYOK の AI エージェントを組み込む方法](/blogs/byok-openrouter-ai-agent-ios-app)に進んでください。アカウント周りは [1つの Better Auth サーバーで Apple でサインイン](/blogs/sign-in-with-apple-better-auth-ios-web)と [Better Auth で Google サインイン](/blogs/google-sign-in-ios-better-auth)、どこからでも編集する構成は [Cloudflare Durable Objects リレーの計画](/blogs/mcp-relay-cloudflare-durable-objects)を見てください。

こうしたガイドが検索で上位に出ているか、AI の回答で引用されているかを確かめたいときは、キーワードと AI 検索での引用を追跡できる [Rankizz](rankizz:inline-guide-tracking) が使えます。
