---
title: Claude Code で App Store のスクリーンショット、ヘッダー、検索結果動画を作った方法
seoTitle: Claude Code で App Store のスクリーンショット、ヘッダー、動画を作る
description: Claude Code で 4 本のアプリの App Store スクリーンショット、ヘッダー動画、検索結果動画を Figma と HyperFrames で作り、API でアップロードするまでの記録です。
category: Apple App Store
publishedAt: 2026-12-13T23:30:00+05:30
updatedAt: 2026-12-14T20:00:00+05:30
order: 177
readTime: 36 min
primaryKeyword: app store screenshot generator
keywords: [app store screenshot generator, app store header image, app store search results video, app store screenshots claude code, figma mcp app store screenshots, app store connect api screenshots, ai app store screenshots, app store product page header, app store screenshot sizes 2026, app store スクリーンショット 作成, app store ヘッダー画像, app store 検索結果 動画, app store スクリーンショット claude code, figma mcp スクリーンショット, AI app store スクリーンショット, app store スクリーンショット サイズ 2026]
related: [app-store-connect-api-screenshots-header-search-assets, how-to-create-app-store-screenshots-figma, design-app-mockups-figma-ai-agent-mcp, ai-agent-test-app-real-iphone-android]
subclipBlurb: Subclip は macOS アプリと MCP ツールを備えた AI 動画エディタです。App Store のスクリーンショットやプレビューに必要な AI の手、人物写真、話すアバター動画を、エージェントが生成できます。
rankizzBlurb: Rankizz は App Store のキーワード順位と、アプリの記事が検索でどう順位を取り、AI 検索に引用されているかを追跡します。新しい掲載情報を公開したあとの確認にぴったりです。
---

Claude Code に 1 つの仕事を任せました。私の iOS アプリ、[Subclip](subclip:inline-viral-captions) の Viral Captions バージョン 2.0 の App Store 掲載素材をまるごと作ることです。iPhone のスクリーンショット 6 枚、iPad のスクリーンショット 6 枚、新しいプロダクトページのヘッダー画像、5 秒の検索結果動画を作り、2.0 の下書きにすべてアップロードするまでです。Claude Code はこれを 1 つのターミナルセッションでやり切りました。MCP サーバー経由の Figma、アプリの実際の画面、AI 画像と話すアバター、ImageMagick、HyperFrames、App Store Connect API を使っています。そのあと、同じパイプラインをさらに 3 本のアプリ、AI Video Editor、Mirror Howl、Panda Stream でも回しました。今回はそれぞれにヘッダー動画と検索結果動画を付けています。

この記事は、その作業を順番どおりに、うまくいかなかった部分も含めてまとめたものです。テンプレートではなく自分のアプリの実際の画面を使う「App Store スクリーンショットジェネレーター」がほしくて、クリック作業をエージェントに任せてもいいと思っている個人開発者向けです。必要なのは Mac、Figma、Claude Code(または MCP に対応した別のエージェント)、App Store Connect のアカウントです。

![Viral Captions 2.0 の最終版 iPhone 用 App Store スクリーンショット 6 枚を、白からペリウィンクルへのグラデーションの上に並べたもの。1:Subclip のロゴ、「in one tap」がネイビーの筆記体になった「Add viral captions in one tap」、「Dynamic Captions」のキャプション付きで男性を映した iPhone を持つ手。2:「12 caption styles that keep them watching」と Styles のグリッド、飛び出した Spotlight のカード。3:「Every word perfectly timed」とエディタ、マスタード色のセーターの女性、飛び出したキャプションのタイムライン。4:「Captions in 99 languages」と飛び出した言語チップ。5:「Export in 1080p ready for every feed」と飛び出した書き出し設定のカード(Size 1080x1920、Frame rate 30 fps、Format MP4、Save to Photos)。6:「Make it yours fonts and colors」と飛び出したカラーの行。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/iphone-screenshots-set-20261213.webp)

![図:8 ステップのパイプライン。1 参考(競合のボード)がスタイルを 2 Talk to Figma MCP で Figma デザインに渡し、そこからレイヤーが 3 アプリの実際の画面へ。実際の画面が Screen レイヤーを埋めて 4 クリーンアップ(9:41、価格表示なし)へ。飛び出し用の切り抜きが 5 AI アバターと手へ、その表紙スライドが 6 ヘッダー画像 3840x1646 へ、同じブランドで 7 検索動画 1920x1280・5 秒へ、PNG と MP4 のファイルが 8 Web 画面か API でアップロードへ。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/pipeline-overview-20261213.webp)

## 先に結論

1. 競合のスクリーンショットセットを 5〜10 個 Figma ファイルに集め、真似するスタイルを 1 つ選びます。
2. Talk to Figma MCP サーバーで Claude Code を Figma につなぎ、各スライドを別々のレイヤーで作らせます。背景、画面、デバイスのフレーム、飛び出すカード、見出しです。
3. 実機でアプリの実際の画面を撮ります。おすすめは [Mirror Howl](/projects/mirror-howl) の MCP サーバーです([最新リリース](https://github.com/proSamik/mirror-howl/releases/latest)、[TestFlight ベータ](https://testflight.apple.com/join/3zDd4t7f))。エージェントが自分でアプリを開き、操作し、スクリーンショットを撮ります。特定の画面を直接開くデバッグ用の起動引数があると速くなります。
4. キャプチャはすべてきれいにします。ステータスバーは 9:41 にし、価格、プラン、クレジットは消します。
5. 人物と手は、真緑のグリーンスクリーンで AI に生成させ、緑を抜いて実際の画面をはめ込みます。
6. ヘッダー(3840x1646、約 6 秒)と検索結果動画(1920x1280、5 秒)を HyperFrames で作ります。アプリの UI ではなくアプリが生み出すものを見せ、重要な文字はセーフボックスに収め、どの動きも継ぎ目なくループさせます。
7. App Store Connect にファイルをドラッグするか、App Store Connect API でアップロードします。スクリーンショットはスクリーンショットセット、ヘッダーと検索動画は App Asset Library です。

## 使ったもの

| ツール | 今回の役割 |
|---|---|
| Claude Code | エージェント。以下のすべてを 1 つのターミナルセッションから操作 |
| [Talk to Figma MCP](https://github.com/proSamik/claude-code-figma-free-mcp-server-plugin/releases/latest) | オープンソースの Figma プラグインと WebSocket の MCP サーバー。Figma 上ですべてのスライドを作成・編集 |
| Mirror Howl MCP | 実機の iPhone、iPad、Android の画面を扱う私の Mac アプリ兼 MCP サーバー。起動、タップ、スワイプ、スクリーンショット。実際の画面を撮るおすすめの方法 |
| [Subclip MCP](subclip:inline-tools-table) | `generate_ai_media` で、手とタブレットの画像、クリエイターの人物写真、話すアバター動画を生成 |
| HyperFrames | HTML と GSAP をフレームごとに MP4 に書き出す。ヘッダー動画と検索結果動画に使用 |
| ImageMagick | ステータスバーの修正、切り抜き、グリーンスクリーンの抜き、アルファなし PNG への統合 |
| App Store Connect API キー | `.p8` キー。リポジトリ外の `~/.appstoreconnect/` に置き、小さな Node スクリプトで短命の JWT に署名 |

![図:エージェント 1 つ、MCP サーバー 3 つ、CLI がいくつか。中央に 1 つのターミナルセッションで動く Claude Code。デザインには Talk to Figma MCP(フレーム、テキスト、画像の塗り、複製、書き出し)、実際の画面には Mirror Howl MCP(launch_app、tap_element、swipe、screenshot)、AI メディアには Subclip MCP(画像と話すアバターの generate_ai_media)、編集・書き出し・アップロードにはシェルのツール(ImageMagick、HyperFrames、App Store Connect API)を使う。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/three-mcps-claude-code-20261213.webp)

## ステップ 1:参考にするスタイルを選ぶ

スタイルは自分で発明せず、すでに結果が出ているものを真似するところから始めます。競合の App Store スクリーンショットのボードを Figma の Overview というページにライトとダークに分けて集め、Captions AI のスタイルを選びました。白からペリウィンクルへのグラデーション、上に短い見出し、中央にスマホ、画面から飛び出すカードが 1 枚、という構成です。

そして、エージェントがどのスライドでも守れるように、ルールを書き出しました。

- グラデーションはスマホの後ろに置き、前には置かない。
- 見出しは Inter Regular の 2 行。幅 1290 px のスライドで、1 行目は約 135〜139 px、2 行目は約 110 px。
- 筆記体のキャッチコピーは表紙だけ。
- どのスライドにもアプリの実際の画面を入れる。
- 手は iPhone の表紙に片手だけ、iPad の表紙に両手だけ。

こういうルールを書くのが、いちばん安上がりな品質管理です。あとからの修正(「文字が大きすぎる」「なんでグラデーションがスマホの上にあるの」)が、長いチャットではなくルールの 1 行になります。

## ステップ 2:Talk to Figma MCP で Figma でデザインする

Talk to Figma MCP を使うと、Claude Code が Figma の本物のレイヤーを作って編集できます。フレーム、長方形、テキスト、ローカルファイルからの画像の塗り、複製、親子付け、移動、リサイズ、塗り、線、角丸、名前の変更、削除、書き出しです。Claude はプラグインのチャンネルに参加してドキュメントを読み、My Apps というページに 1290x2796 の iPhone スライド 6 枚と、2732x2048(横向き)の iPad スライド 6 枚を作り、続いてほかの 3 本のアプリでも同じ列を作りました。セットアップは [AI エージェントで Figma のアプリモックアップを作る方法](/blogs/design-app-mockups-figma-ai-agent-mcp)に、デスクトップなしで動かす方法は [Figma MCP サーバーをヘッドレス Linux VPS で動かす方法](/blogs/figma-mcp-server-linux-vps-headless)にまとめています。

![4 本のアプリすべてが載った Figma の My Apps ページ。アプリごとに 1 ブロック。いちばん上は Viral Captions で、iPhone のスライド 6 枚、ヘッダーと古い検索結果デザイン、iPad のスライド 6 枚。続いて AI Video Editor(「Edit videos with AI, just say what you want」、Edit on a timeline、Animated captions、Style captions、Motion graphics、Motion templates)、Mirror Howl(「Your iPhone on your Mac's screen」、Share your screen、Your camera、Control it、Send files、Stays on your local network)、Panda Stream(iPad のみ:「Your iPad is the streaming studio」、Five scenes、Auto-zoom clicks、Magnify any detail、Any camera、Light on your Mac)。各ブロックの右には、ヘッダー動画と検索結果動画のポスター画像と、編集できるプロジェクトへのリンク。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/figma-my-apps-four-apps-20261213.webp)

### すべての要素を編集できるレイヤーのままにする

いちばん役立ったルールは、Figma では何も統合しないことでした。各スライドは、名前を付けた別々のレイヤーを持つフレームです。

```text
Slide 03 (1290x2796)
  Background gradient
  Screen              <- the cleaned real screenshot, an image fill
  iPhone frame
  Dynamic Island
  Pop shadow          <- a blurred PNG, its own layer
  Pop card            <- a crop of the same screenshot
  Headline
  Headline line 2
```

こうしておけば、「文字を 40 px 上げて」や「画面を新しいキャプチャに差し替えて」がツール呼び出し 1 回で済み、あとから手で直すこともできます。

スライドの内容はこうです。

| スライド | 見出し | 飛び出すもの |
|---|---|---|
| 01 表紙 | Add viral captions / in one tap | ロゴ、カラーのワードマーク、「Dynamic Captions」を映したスマホを持つ手 |
| 02 | 12 caption styles / that keep them watching | 選択中のスタイルのカードと名前のピル |
| 03 | Every word / perfectly timed | エディタのキャプショントラック |
| 04 | Captions in / 99 languages | 言語チップ |
| 05 | Export in 1080p / ready for every feed | 書き出し設定のカード |
| 06 | Make it yours / fonts and colors | カラーの行 |

### 飛び出すカードのパターン

飛び出すカードは、実際のスクリーンショットの一部を切り抜いて拡大し、同じ場所に重ねたものです。スライドごとに 1 つの機能へ目が向きます。うまくいったレシピは次のとおりです。

- きれいにしたスクリーンショットから領域を切り抜く(ImageMagick の `-crop`)。
- 1.15〜1.6 倍に拡大し、画面上の同じ場所の中央に置く。
- 白の 5 px の線、不透明度 90%、角丸 26〜34。
- 下に、ぼかした影の PNG を別レイヤーで置く。Figma のエフェクトは使わない。

### ぶつかった制限

作業中、MCP にはいくつか弱点がありました。どれも今は私がフォークした Talk to Figma MCP で直してあり、新しいツールは [GitHub の最新リリース](https://github.com/proSamik/claude-code-figma-free-mcp-server-plugin/releases/latest)に入っています。`set_rotation`、`set_text_style`、`set_text_range_fill`、`set_hyperlink`、絶対座標、親を指定した複製、`pageId`、画像の縮小です。それぞれの制限と、代わりに使うものは次のとおりです。

- **回転ツールがなかった。** 今は `nodeId` と `degrees` を渡す `set_rotation` で、ノードを自分の中心で回転できます。傾けたカードは置いた場所から動きません。
- **`create_text` は Inter だけだった。** 今は `create_text` に `fontFamily` と `fontStyle`(たとえば "Montserrat" と "Bold")を渡せて、`fontWeight` もそのまま使えます。`set_text_style` で、既存のテキストのフォント、サイズ、`lineHeight`、`letterSpacing`、`textAlign` を変えられます。フォントがない場合は、いちばん近いスタイルか Inter に切り替え、結果にそう書かれます。
- **画像の塗りは 4096 px まで。** Figma 側の上限は今もありますが、`set_image_fill` が大きな PNG と JPEG をサーバー側で先に縮小し、縦横比を保ったうえで、元のサイズと送ったサイズを報告します。4096 px を超える GIF と WEBP は、今も先にリサイズが必要です。
- **`move_node` と `set_parent` の座標は親からの相対位置だった。** `absolute: true` を付ければ、入れ子のフレームの中でも x と y がページ上の座標になります。
- **`clone_node` は複製を元の親の中に作っていた。** テンプレートのグループ内だと、複製がグループの中に消えてしまいました。今は `clone_node` に `parentId`(フレームかページの ID)と x、y を渡せるので、複製が最初から狙った場所に置かれます。
- **`parentId` なしの `create_text` は、開いているページに置かれていた。** 今は `create_text`、`create_rectangle`、`create_frame` に `pageId` を渡せて、結果には必ずノードが置かれたページが書かれます。
- **範囲ごとに文字色を変えられなかった。** 2 色のワードマーク(ネイビー #153591 の「Sub」とティール #26C9D5 の「clip」)は、1 つのグループに入れた 2 つのテキストレイヤーでした。今はテキストレイヤー 1 つと、`ranges` のリストを渡す `set_text_range_fill` の呼び出し 1 回で済みます。
- **テキストにリンクを付けられなかった。** 今は `set_hyperlink` で、テキストレイヤー(またはその一部の範囲)に URL を付けられます。ボード上の各アプリのブロックから、編集できる動画プロジェクトへのリンクはこれで付けています。

これらの変更には、[最新リリース](https://github.com/proSamik/claude-code-figma-free-mcp-server-plugin/releases/latest)の MCP サーバーと Figma プラグインが必要です。更新したら、サーバーを再起動してプラグインを実行し直してください。

## ステップ 3:アプリの実際の画面を撮る

スクリーンショットを信じてもらえるかどうかは、実際の画面で決まります。そして多くのジェネレーターが省いているのもここです。今回のスライドは、どれも実際のプロジェクトが入った本物のアプリを映しています。こうした画面をいちばん速く撮るには、アプリが目的の画面を直接開くようにして、実機でエージェントにキャプチャさせることです。

![図:実際の画面を開く、撮る、きれいにする、置く。起動引数付きのデバッグビルドが、アプリ内のデモプロジェクト(キャプションはデバイス上で文字起こし)の実データで画面を開く。Mirror Howl MCP がアプリを起動して操作し、目的のパネルのスクリーンショットを撮る。ImageMagick が生の PNG を、9:41 のステータスバーで価格表示のないきれいな PNG にする。きれいな PNG は各スライドの Figma の Screen レイヤーに入り、切り抜いた領域が 1.15〜1.6 倍に拡大され、線と影のレイヤーが付いた飛び出すカードになる。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/real-screen-capture-flow-20261213.webp)

### 画面を直接開くデバッグ用の起動引数を足す

起動引数があれば、「5 画面タップして祈る」が 1 回の起動で済みます。私のデバッグビルドは、次の引数を読みます。

```text
-debugOpenLatest YES     open the newest project in the editor
-debugEditor export      open a panel: export, language, colors, style, font, words or position
-debugTab styles         open the Styles tab
-debugSeek 7.2           put the playhead at 7.2 s
-vc.onboarded.v2 YES     skip onboarding (works in any build)
-appearance light        force the light theme (works in any build)
```

iOS では `-key value` 形式の起動引数が `UserDefaults` に入るので、アプリ側はデバッグビルドでそれを読む数行を足すだけです。考え方のスケッチで、私の実際のコードではありません。

```swift
#if DEBUG
let defaults = UserDefaults.standard
if defaults.bool(forKey: "debugOpenLatest") { router.openNewestProject() }
if let panel = defaults.string(forKey: "debugEditor") { router.openEditorPanel(panel) }
#endif
```

`-appearance light` は重要でした。iPad がダークモードになっていて、スライドはライトだったからです。

### 自分の本物のデータではなく、デモプロジェクトを使う

画面には、本物らしく見えて、個人的な情報を何も含まない中身が必要です。私は短い話すアバター動画を生成し(ステップ 5)、小さなスクリプトでアプリのプロジェクト形式に包んで、アプリのコンテナにコピーし、デバッグ用のフックで開きました。あとはアプリがデバイス上で文字起こしするので、キャプション、タイムライン、単語チップはすべてアプリの本物の出力です。プロジェクト名は「My caption secret」で、エディタのスクリーンショットにも写っています。

新しく入れた iPad のビルドでは、文字起こしの前にサインインを求められました。サインインは人の仕事なので、エージェントは認証情報を入力する代わりに、文字起こし済みのプロジェクトを iPhone からコピーしました。

### Mirror Howl の MCP サーバーでキャプチャする

スクリーンショットそのものを撮るなら、[Mirror Howl](https://github.com/proSamik/mirror-howl) をおすすめします。実機の iPhone、iPad、Android スマホの画面を共有・操作し、MCP でエージェントに公開する、私のオープンソースの Mac アプリです。Mac アプリは [GitHub の最新リリース](https://github.com/proSamik/mirror-howl/releases/latest)から、iPhone と iPad のアプリは [TestFlight の公開ベータ](https://testflight.apple.com/join/3zDd4t7f)から入手できます。つないでおけば、エージェントがキャプチャの流れを自分だけで回せます。

1. `list_devices` で iPhone か iPad を選ぶ。
2. `launch_app` でアプリを開く。起動引数は、それを渡した起動(たとえば Xcode のスキームからの起動)にしか効きません。特定のパネルが必要なときはデバッグビルドをそうやって起動し、そのあとをエージェントに任せます。
3. `get_ui_tree` と `tap_element` で表示されているテキストを頼りに画面を移動するか、`tap` と `swipe` で位置を指定して操作する。
4. `screenshot` でフレームを保存し、操作のたびに `screenshot` をもう一度撮って、画面が変わったかを確かめる。

プロンプトはこんな感じで十分です。

```text
Use the mirror-howl MCP server on the iPhone.
Open my app, wait 1500 ms, and take a screenshot.
Tap "Styles", wait, screenshot. Open the newest project, tap "Language", wait, screenshot.
Save each screenshot as a PNG with the screen name. Don't tap Buy, Subscribe or Delete.
```

呼び出しごとの所要時間を含めた詳しい手順は、[AI エージェントに実機の iPhone と Android でアプリをテストさせる方法](/blogs/ai-agent-test-app-real-iphone-android)にあります。アプリをテストするツールが、そのまま掲載用の画面集めにも使えます。

## ステップ 4:キャプチャをすべてきれいにする

撮ったままのキャプチャは、スライドに使う前に 2 つ直す必要があります。ステータスバーをきれいにすることと、価格表示を消すことです。Apple の掲載情報では、スクリーンショットに価格やプランを載せるべきではありません。それに、実際の時刻、電波、画面共有のピルが写っていると雑然と見えます。

使ったルールです。

- 実際のステータスバー(実際の時刻、5G、画面共有のピル)を、**9:41**、電波フル、バッテリー満タンに置き換える。
- 価格やプランに関するものはすべて消す。「Included with your pass」、「Sign in, then get a pass to export」、「Credits」の行、「no credits」のフッター。
- 文字を置き換えるなら、事実だけにする。Credits の行は「Format MP4」にしました。アプリは実際に MP4 で書き出すからです。
- アプリ自身のフォントサイズと色に合わせる。`magick ... -trim -format '%wx%h%O'` で元の文字を測り、背景から拾った色で塗りつぶして、SF Pro で新しい文字を描きます。

![iPhone のエディタのキャプチャの修正前と修正後。左の生のキャプチャでは、ステータスバーに 21:13、緑のアイコンの黒い画面共有ピル、電波、5G、バッテリー 100 が出ている。右のきれいな版は 9:41、電波、バッテリー。どちらも「My caption secret」のエディタで、マスタード色のセーターの女性、キャプション「little secret. I add」、単語チップ「Okay, here'...」「little secre...」のタイムライン、ツールバーの Edit text、Style、Font、Words、Position、Colors が写っている。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/raw-vs-clean-editor-20261213.webp)

![書き出し画面の修正前と修正後。左の生のキャプチャには、タイトルの下に「Included with your pass」、「None on this iPhone」と書かれた Credits の行、「Renders on this iPhone, no credits. Keep the app open until it's done.」というフッターがある。右のきれいな版ではパスの行がなく、行は「Format MP4」、フッターは「Renders on this iPhone. Keep the app open until it's done.」。どちらも Size 1080x1920、Frame rate 30 fps、Save to Photos がオンで、Export video ボタンがある。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/raw-vs-clean-export-20261213.webp)

クリーンアップ用スクリプトの抜粋です。ステータスバーは ImageMagick の操作のリストとして 1 回だけ定義し、すべての画面で使い回しています。

```bash
BG='#F4F6FB'; INK='#0B0B0D'; SB=/Library/Fonts/SF-Pro-Display-Semibold.otf
status=(-fill "$BG" -draw "rectangle 0,0 1178,150"
  -font $SB -pointsize 50 -fill "$INK" -annotate +110+100 "9:41"
  -draw "roundrectangle 925,82 935,100 2,2" -draw "roundrectangle 942,74 952,100 2,2"
  -draw "roundrectangle 959,66 969,100 2,2" -draw "roundrectangle 976,58 986,100 2,2")

# Text as separate trimmed images, so they can be placed exactly
magick -background none -font SFNS.ttf -pointsize 49 -fill '#181E38' label:"Format" -trim +repage _fmt.png
magick -background none -font SFNS.ttf -pointsize 49 -fill '#505874' label:"MP4" -trim +repage _mp4.png

magick export-raw.png -colorspace sRGB "${status[@]}" \
  -fill "$BG" -draw "rectangle 300,622 860,690" \
  -fill white -draw "rectangle 100,1222 380,1295" -draw "rectangle 560,1222 1085,1295" \
  _fmt.png -geometry +112+1233 -composite \
  -alpha off -type TrueColor export-clean.png
```

ピクセルの座標は私の画面専用なので、自分の画面で測ってください。出力は、App Store Connect が求めるとおり、アルファなしの RGB の PNG にします(`-alpha off -type TrueColor`)。

スクリーンショットには本物のバグも写ります。iPad の書き出し画面には「On this iPhone」と出ていましたし、iPad のエディタのツールバーは最初の項目が切れていました。直すのは画像ではなくアプリです。

## ステップ 5:AI のアバターと手

スライドの人物は AI で生成していますが、手に持っている画面は本物です。生成には [Subclip](subclip:inline-ai-avatar) の MCP ツール `generate_ai_media` を使いました。画像モデルと話すアバターのモデルを 1 回の呼び出しでエージェントに使わせられるツールで、コストも作業しながら確認できるようにしていました。

### デモプロジェクト用の話すアバター

まずクリエイターの人物写真を作り、そこから話すアバターを作ります。アバター動画はアプリ内のデモプロジェクトなので、エディタ、言語、カラーのどの画面にも同じ人物が出てきます。

![話すアバターに使った AI 生成のクリエイターの人物写真。マスタード色のニットセーターを着た、黒い巻き毛の笑顔の女性が右手で身振りをしている。背景は植物と本棚のある明るい自宅スタジオ。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-avatar-still-20261213.webp)

```js
// portrait: 9:16, 2K, 3.53 credits
generate_ai_media({ kind: "image", modelId: "nano-banana-2.1", aspectRatio: "9:16",
  prompt: "Creator portrait, woman in a mustard sweater, home studio...", confirmed: true })

// talking avatar from that portrait, voice generated on the server
generate_ai_media({
  kind: "avatar", modelId: "p-video-avatar", resolution: "1080p", projectId,
  sourceAssets: [{ role: "reference", sourceFileId: "<imported portrait>" }],
  speech: { text: "Okay, here's my little secret. I add captions to every video in one tap...",
            modelId: "inworld-tts", voiceId: "<voice>" },
  prompt: "Friendly, natural creator delivery...",
  confirmed: true
})
// then poll get_ai_operation until it finishes
```

アバターは 12 秒、1088x1920 の動画で返ってきて、35.65 クレジットかかりました。最初に表示された見積もりは約 64 クレジットと高めでした。音声を 19 秒と見込んでいたからで、実際の請求は 11 秒の音声に基づいていました。見積もりは事前に、請求は事後に確認しましょう。

### グリーンスクリーンの手

AI は手を描くのは得意ですが、アプリの UI は苦手です。そこで、**真緑の画面** のデバイスを持つ手を生成させ、あとから本物の画面をはめ込みました。

- **iPhone の表紙:** `nano-banana-2.1`、2:3、1K、2.36 クレジット。プロンプトでは、スマホをまっすぐ立ててカメラに向け、画面は真緑の #00FF00、指を左端に回して親指を右側に置き、背景は真っ白、と指定しました。
- **iPad の表紙:** `nano-banana-2.1`、4:3、2K、3.53 クレジット。横向きのタブレットを両手で持ち、画面はグリーンスクリーン。

![図:グリーンスクリーンの AI の手と、2 通りの抜き方。Subclip MCP の nano-banana-2.1 で、手と真緑の画面を生成する。スマホの場合:切り抜きは「白でもスマホの内側でもない部分」。画面が揃うようにマスクを拡大し、上に自前の iPhone フレームと Dynamic Island を重ねる。タブレットの場合:緑の度合いは G から R と B の最大値を引いたもの。0.22 より上は透明、0.08〜0.22 はなめらかな境界。そのアルファで親指の緑かぶりを除き、生成されたベゼルを残して、下に本物の画面を置く。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/green-screen-keying-20261213.webp)

2 つの表紙では、抜き方を変える必要がありました。

**iPhone:手を残し、スマホを捨てる。** 切り抜きは、白い背景でも生成されたスマホの内側でもない部分すべてです。生成されたスマホの画面の枠が私の本物の iPhone フレームに揃うように拡大し、その上に私のフレームを重ねて、生成されたスマホ(ノッチがありませんでした)を隠します。画面の上には黒い Dynamic Island のレイヤーを置きます。

![iPhone の表紙の 3 ステップ。左:白い背景に、明るい緑の画面のスマホを持つ生成された手。中央:切り抜き。淡い青の背景に手とスマホの輪郭があり、画面部分は空。右:完成した表紙スライド。Subclip のロゴ、「Add viral captions in one tap」、「Dynamic Captions」のキャプション付きで男性を映し、9:41 のステータスバーがある iPhone を持つ手。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/hand-green-screen-steps-20261213.webp)

**iPad:緑を抜き、ベゼルを残す。** こちらは生成されたタブレットのベゼルを残したので、緑をきちんと抜く必要がありました。緑の度合いは `G - max(R, B)` で、0.22 より上は完全に透明、0.08〜0.22 はなめらかな境界にします。続いて緑かぶりを除去し、親指が緑に光らないように緑を戻します。本物の画面は下に置き、親指はベゼルの手前に残します。ロジックを ImageMagick のコマンド 1 つにすると、こうなります。

```bash
# alpha: opaque below 0.08 greenness, clear above 0.22, linear in between; then despill
magick hands-tablet.png \
  \( +clone -fx "clamp((0.22-(g-max(r,b)))/0.14)" \) \
  -alpha off -compose CopyOpacity -composite \
  -channel G -fx "min(g,max(r,b))" +channel \
  PNG32:hands-tablet-keyed.png
```

![iPad の表紙の 2 ステップ。左:白い背景に、明るい緑の画面の横向きタブレットを持つ生成された両手。右:完成した iPad の表紙。Subclip のロゴ、「Add viral captions in one tap」、同じ両手が持つ iPad には、マスタード色のセーターの女性、キャプション「word lands right」、タイムラインを表示した Viral Captions のエディタ。親指はベゼルの上にある。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ipad-two-hands-steps-20261213.webp)

1 つ落とし穴がありました。iPad のスクリーンショットの比率(1.4515)が、生成されたタブレットの画面(1.427)と合わなかったのです。切り抜くと左右がそれぞれ約 24 px 欠けるので、代わりに上下をアプリの背景色で埋めました。

![最終版の iPad 用 App Store スクリーンショット 6 枚を、白からペリウィンクルへのグラデーションの上に 3 枚ずつ 2 段で並べたもの。iPad を両手で持つ表紙の「Add viral captions in one tap」、大きなスタイルカード 3 枚の「12 caption styles that keep them watching」、エディタのタイムラインが飛び出した「Every word perfectly timed」、言語チップの「Captions in 99 languages」、書き出し設定の「Export in 1080p ready for every feed」、カラーの行の「Make it yours fonts and colors」。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ipad-screenshots-set-20261213.webp)

掲載素材全体の AI メディアにかかったのは、Subclip のクレジットで約 45 です。画像が 2.36 + 3.53 + 3.53、アバターが 35.65 でした。

### さらに 3 本のアプリも同じパイプラインで

Viral Captions のあと、私のほかのアプリ 3 本でも同じ手順を回しました。同じ Figma のレイヤー構成、実際のキャプチャ、9:41 へのクリーンアップ、表紙の AI の手です。アプリごとに配色と見出しを変え、載せるのはそのアプリが本当にできることだけにしました。

| アプリ | デバイス | 見出し(1 行目 / 2 行目) |
|---|---|---|
| AI Video Editor | iPhone、iPad | Edit videos with AI / just say what you want; Edit on a timeline / trim, layer and arrange; Animated captions / pick a style, see it live; Style captions / fonts, colors and size; Motion graphics / add them to any video; Motion templates / product demos, titles and more |
| Mirror Howl | iPhone、iPad | Your iPhone / on your Mac's screen; Share your screen / live on your Mac; Your camera / as your Mac's webcam; Control it / from your Mac; Send files / to and from your Mac; Stays on your / local network |
| Panda Stream | iPad のみ | Your iPad / is the streaming studio; Five scenes / one tap to switch; Auto-zoom clicks / or follow the cursor; Magnify any detail / with a lens on the cursor; Any camera / Mac, iPhone, webcam or iPad; Light on your Mac / the iPad mixes the show |

![AI Video Editor の iPhone 用 App Store スクリーンショット 6 枚を、白から青へのグラデーションの上に並べたもの。iPhone を持つ手と「Edit videos with AI, just say what you want」の表紙、タイムラインが飛び出した「Edit on a timeline, trim, layer and arrange」、キャプションスタイルのカードの「Animated captions, pick a style, see it live」、フォント一覧の「Style captions, fonts, colors and size」、モーショングラフィックスのパネルの「Motion graphics, add them to any video」、テンプレートギャラリーの「Motion templates, product demos, titles and more」。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-video-editor-iphone-set-20261213.webp)

![AI Video Editor の iPad 用 App Store スクリーンショット 6 枚を 3 枚ずつ 2 段で並べたもの。AI アバター入りのエディタを映した iPad を両手で持つ表紙に続き、タイムライン、アニメーションキャプション、キャプションスタイル、モーショングラフィックス、モーションテンプレートのスライド。どれも 2 行の見出しの下に iPad の実際の画面がある。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-video-editor-ipad-set-20261213.webp)

![Mirror Howl の iPhone 用 App Store スクリーンショット 6 枚を、明るいグレーのグラデーションの上に並べたもの。iPhone を持つ手と「Your iPhone on your Mac's screen」の表紙、「Share your screen live on your Mac」、「Your camera as your Mac's webcam」、「Control it from your Mac」、「Send files to and from your Mac」、「Stays on your local network」。どれも Mirror Howl の実際の画面と、飛び出すカードがある。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/mirror-howl-iphone-set-20261213.webp)

![Mirror Howl の iPad 用 App Store スクリーンショット 6 枚を、明るいグレーのグラデーションの上にダークモードで 3 枚ずつ 2 段で並べたもの。iPad を両手で持つ「Your iPad on your Mac's screen」の表紙に続き、ミラーリングした計算機が飛び出す画面共有、カメラ、操作、ファイル送信、ローカルネットワーク内で完結、のスライド。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/mirror-howl-ipad-set-20261213.webp)

![Panda Stream の iPad 用 App Store スクリーンショット 6 枚を、明るいグレーのグラデーションの上に 3 枚ずつ 2 段で並べたもの。iPad を両手で持つ「Your iPad is the streaming studio」の表紙に続き、「Five scenes, one tap to switch」、「Auto-zoom clicks or follow the cursor」、「Magnify any detail with a lens on the cursor」、「Any camera, Mac, iPhone, webcam or iPad」、「Light on your Mac, the iPad mixes the show」。どれも Mac の画面と、カメラ役の AI アバターが入った Panda Stream のスタジオを映している。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/panda-stream-ipad-set-20261213.webp)

Mirror Howl と Panda Stream はオープンソースです。試すなら、Mirror Howl は [GitHub のリリース](https://github.com/proSamik/mirror-howl/releases/latest)と [TestFlight ベータ](https://testflight.apple.com/join/3zDd4t7f)から、Panda Stream は [GitHub のリリース](https://github.com/proSamik/panda-stream/releases/latest)と [TestFlight ベータ](https://testflight.apple.com/join/Yv1tAyzA)からどうぞ。

## ステップ 6:ヘッダーと検索結果動画を設計する

プロダクトページのヘッダーと検索結果素材は、静止画でも短い動画でもかまいません。私は 4 本のアプリすべてで動画にしました。3840x1646 で 6 秒のヘッダーと、1920x1280 で 5 秒の検索結果動画で、Viral Captions は先に静止画のヘッダーと検索動画で出しましたが、ほかの 3 本にヘッダー動画ができたあと、その静止画のヘッダーも動画に差し替えました。

### UI ではなく、できあがるものを見せる

うまくいったのは、このルールのおかげです。**アプリの画面ではなく、アプリが生み出すものを見せる。** AI Video Editor、Mirror Howl、Panda Stream の最初の版は、アプリのスクリーンショットに枠を付けてグラデーションの上に浮かべた「UI カード」でした。3 本とも没にしました。UI は 2 スクロール下のスクリーンショットがすでに見せています。ヘッダーと検索のタイルは、その結果がほしいかどうかを決める場所です。そこで今は、どの動画もできあがった成果を見せています。AI Video Editor はキャプション付きのクリップとモーショングラフィックス、Mirror Howl はエージェントがスマホを操作する Mac のデスクトップ、Panda Stream はライブ配信の画面、Viral Captions はキャプションスタイルです。

### サイズと形式

| | ヘッダー動画 | 検索結果動画 |
|---|---|---|
| サイズ | 3840x1646 | 1920x1280(3:2、最大 3840x2560) |
| 長さ | 約 6 秒 | 5 秒(5〜30 秒まで可) |
| フレームレート | 30 fps | 30 fps |
| コーデック | H.264、yuv420p | H.264、yuv420p |
| 音声 | 音声トラックなし(`ffmpeg -an`) | 音声トラックなし(`ffmpeg -an`) |
| 必ず見えるべき範囲 | セーフボックス:x 1097〜2743、y 493〜1154 | 3840x2560 のとき x 836、y 765 から 2168x1030 のセーフエリア |

ヘッダーは幅の狭い画面では切れるので、アプリ名、見出し、いちばん見せたいものはセーフボックス(中央の 1646x661)に入れます。その外側は、消えてもかまわない飾りです。どちらの動画も無音で再生されるので、無音を入れるのではなく、音声トラックそのものを外しました。

### 本物の素材だけを使う

これらの動画のピクセルは、すべて本物から来ています。実際のアプリのキャプチャ、AI Video Editor の実際のテンプレートのプレビューと書き出し、Panda Stream の実際のシーンレイアウト、そして唯一の人物としてステップ 5 と同じ AI アバターです。ストックの人物、AI が生成したアプリの UI、アプリにない機能、価格はどれも入れていません。

### 4 本の結果

Viral Captions は「tap」をタップすると、キャプションスタイルが次々に現れます。検索動画はキャプションスタイルの壁です。

![Viral Captions のヘッダー動画(アニメーション)。最初は Subclip のロゴと「Add viral captions in one tap」が中央にあり、黄色い 3D の指差しが波紋とともに「tap」をタップする。文字が上へ移動し、クリエイターを映した縦長のキャプションスタイルの動画 7 本が左から右へ 1 本ずつ現れる(「building with Subclip」「If your videos」「feel boring」、大きめの中央のカードに「Dynamic Captions」、「moments people REMEMBER」「right captions can」「that already look good feel native」)。最後にすべてのカードが一斉に光り、少し拡大して元に戻る。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/viral-captions-header-video-20261213.webp)

![Viral Captions の検索結果動画(アニメーション)。上部の Subclip のロゴと「Add viral captions in one tap」は固定で、その下で本物のキャプションスタイルのカード 7 列が、列ごとに上と下へ交互にスクロールする。継ぎ目のない 5 秒のループ。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/viral-captions-search-video-20261213.webp)

AI Video Editor は、プロンプトを入力すると編集済みの動画ができあがる様子を見せます。

![AI Video Editor のヘッダー動画(アニメーション)。上部にアプリアイコン、「AI Video Editor」、キャッチコピー「Edit videos with AI, just say what you want」。その下に縦長のカード 7 枚の列(円グラフ、キャプション付きのマスタード色のセーターの AI アバターの女性、成長グラフ、フックの絵入りの「4 HOOK MISTAKES」や番号付きロードマップなどのモーショングラフィックス)。プロンプトバーに「Add captions and a punchy title」と入力されると、中央のカードに「my little SECRET」のタイトルと 1 語ずつのキャプションが付く。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-video-editor-header-video-20261213.webp)

![AI Video Editor の検索結果動画(アニメーション)。左にアプリアイコンと「Edit videos with AI, just say what you want」。右にはグラフのカードと「4 HOOK MISTAKES」のカードに挟まれた、AI アバターの大きなカード。その下のプロンプトバーに「Add captions and a punchy title」と入力され、送信ボタンがチェックに変わり、「my little SECRET」のタイトルとキャプション「I add captions」「in one tap」が出ると同時にアバターのカードが少しズームインする。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-video-editor-search-video-20261213.webp)

Mirror Howl は、Mac 上のエージェントが実機を操作する様子を見せます。

![Mirror Howl のヘッダー動画(アニメーション)。左に AI アバターを映した iPhone、中央に Mirror Howl のアイコンと「Your iPhone and iPad live on your Mac's screen」、右に Mac のデスクトップ。デスクトップにはウェブカメラのウィンドウ、ログが 1 行ずつ打ち出されるエージェントのパネル、ミラーリングした iPad の計算機がある。エージェントが 9、×、8、= をタップして表示が 72 になり、続いてマウスカーソルが AC をタップし、写真が iPhone から Mac の Mirror Howl フォルダへ飛んでいく。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/mirror-howl-header-video-20261213.webp)

![Mirror Howl の検索結果動画(アニメーション)。左に AI アバターを映した iPhone、Mirror Howl のブランドと「Your iPhone and iPad live on your Mac's screen」、そして Mac のデスクトップ。カーソルがミラーリングした計算機で 9、×、8、= をクリックして 72 を表示し、続いて AC を押す。その間に写真が iPhone から Mac の Mirror Howl フォルダへ飛んでいく。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/mirror-howl-search-video-20261213.webp)

Panda Stream は、iPad が生み出すライブ配信を見せます。

![Panda Stream のヘッダー動画(アニメーション)。上部に Panda Stream のアイコンと「Your iPad is the streaming studio」、その下にライブ配信の画面 5 枚の列。AI アバターのカメラ映像、Mac の画面とカメラを並べたシーン、ピクチャーインピクチャー、全画面、カメラ、「Be right back」のシーンを切り替え、クリックでの自動ズームと拡大鏡のレンズが出る大きな中央の配信、右端に「Be right back」のカード。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/panda-stream-header-video-20261213.webp)

![Panda Stream の検索結果動画(アニメーション)。左に Panda Stream のアイコン、大きな文字の「Your iPad」と「is the streaming studio」。右では赤い LIVE バッジ付きのライブ配信のカード 2 列が、上へ途切れなくスクロールする。隅にカメラが入った Mac の画面、左右に並べたシーン、AI アバターのアップ、Mac の画面に重ねた拡大鏡のレンズ、「Be right back」のカード。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/panda-stream-search-video-20261213.webp)

フレームを 1 つずつ確認したい人向けに、それぞれ小さな MP4 も置いています。AI Video Editor の[ヘッダー](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-video-editor-header-video-20261213.mp4)と[検索](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/ai-video-editor-search-video-20261213.mp4)、Mirror Howl の[ヘッダー](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/mirror-howl-header-video-20261213.mp4)と[検索](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/mirror-howl-search-video-20261213.mp4)、Panda Stream の[ヘッダー](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/panda-stream-header-video-20261213.mp4)と[検索](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/panda-stream-search-video-20261213.mp4)、Viral Captions の[ヘッダー](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/viral-captions-header-video-20261213.mp4)と[検索](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/viral-captions-search-video-20261213.mp4)です。

### 編集できるプロジェクトとして開く

各アプリのヘッダーと検索結果動画は、編集できる [Subclip](subclip:inline-showcase-projects) のプロジェクトにもなっています。HyperFrames のコンポジションがそれぞれ独立したレイヤーなので、開いて見出しを変えたりカードを差し替えたりして、自分の動画を書き出せます。

- [Viral Captions](https://www.subclip.app/showcase/o66Hn37)
- [AI Video Editor](https://www.subclip.app/showcase/1QjBf6T)
- [Mirror Howl](https://www.subclip.app/showcase/A1PvV3N)
- [Panda Stream](https://www.subclip.app/showcase/EhfTAfV)

## ステップ 7:HyperFrames で動画を作る

HyperFrames は、一時停止した GSAP タイムラインを持つ HTML ページを動画にします。タイムラインを各フレームにシークし、スクリーンショットを撮り、フレームをエンコードする仕組みです。どのフレームも時刻から計算されるので、書き出しの結果は毎回同じになり、同じファイルをブラウザで開いてさっと確認することもできます。

### プロジェクトを始める

```bash
npx hyperframes init search --example blank --non-interactive
cd search
# put your real captures, clips and icon in assets/, then edit index.html
npx hyperframes preview        # optional: scrub it in the studio
```

### コンポジションの骨組み

これは 1920x1280、5 秒の検索結果動画のための、短く削ったものの実際に動く `index.html` です。タイミング属性を持つコンポジションのルートが 1 つ、独自のタイミングを持つ動画クリップ、`window.__timelines` に登録した一時停止の GSAP タイムラインで構成しています。どのトゥイーンも最後には開始位置に戻るので、ループします。ヘッダーにするなら、サイズを 3840x1646 に、長さを 6 に変えてください。

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1920, height=1280" />
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { width: 1920px; height: 1280px; overflow: hidden; background: #fdfeff; }
      #root { position: relative; width: 1920px; height: 1280px; overflow: hidden; font-family: "Inter", system-ui, sans-serif; }
      #brand { position: absolute; left: 130px; top: 452px; font-size: 50px; font-weight: 600; color: #0b0b0d; }
      #line1 { position: absolute; left: 130px; top: 590px; font-size: 74px; color: #0b0b0d; white-space: nowrap; }
      .card { position: absolute; width: 330px; height: 587px; border-radius: 28px; overflow: hidden;
        border: 3px solid rgba(255, 255, 255, 0.92); box-shadow: 0 28px 60px rgba(42, 63, 102, 0.26); }
      .card video { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="5" data-width="1920" data-height="1280">
      <div id="brand">My App</div>
      <div id="line1">The result, in one line</div>
      <div id="hero" class="card" style="left: 1150px; top: 300px">
        <video id="hero-v" class="clip" src="assets/result.mp4" muted playsinline
               data-start="0" data-duration="5" data-track-index="1"></video>
      </div>
    </div>
    <script>
      const D = 5;
      const tl = gsap.timeline({ paused: true });
      // drift down and back up: at t = D the card is exactly where it was at t = 0
      tl.fromTo("#hero", { y: 0 }, { y: 14, duration: D / 2, ease: "sine.inOut", immediateRender: false }, 0)
        .to("#hero", { y: 0, duration: D / 2, ease: "sine.inOut" }, D / 2);
      tl.set({}, {}, D); // pin the timeline length to the composition length
      window.__timelines = window.__timelines || {};
      window.__timelines["main"] = tl;
    </script>
  </body>
</html>
```

HyperFrames が頼りにしているのは次の部分です。ルートの `data-composition-id`、`data-start`、`data-duration`、`data-width`、`data-height`。各 `<video>` クリップの `data-start`、`data-duration`(必要なら `data-media-start` も)で、これは HyperFrames が自分でフレームごとにシークします(`<video>` にはどれも `id` が必要で、ないと止まった映像で書き出されます)。そして `paused` で作り、コンポジションの ID で登録したタイムラインです。`tl.play()` は呼ばず、`setTimeout` や CSS アニメーションも使わないでください。タイムラインで動かしていないものは、書き出しに入りません。

### 継ぎ目なくループさせる

App Store はこれらの動画をループ再生するので、最後のフレームが最初のフレームに自然につながる必要があります。ルールは 3 つです。

1. **どのトゥイーンも最後には開始位置に戻る。** 下に流れたカードは戻り、ズームインしたら元に戻り、出てきた文字は `D` までに消える(または t = 0 の状態に戻る)。
2. **スクロールはちょうど 1 周期分だけ動かす。** `P` ピクセルごとに中身が繰り返す列は、`ease: "none"` で `D` 秒かけてちょうど `P` だけ動かします。そうすれば `D` のフレームが 0 のフレームと同じになります。下の図は Viral Captions の壁で、カード 2 枚 1 組の 880 px を 5 秒で動かしています。
3. **カード内の動画は、自分の最初のフレームへクロスフェードさせる。** クリップは 5 秒で勝手にループしてはくれないので、同じクリップの 2 つ目のコピーを、ソース上で 0.5 秒早い位置から始めて最後の 0.5 秒だけ上に重ね、フェードインさせます。`D` の時点で、コピーはメインのクリップが 0 で映していたのとまったく同じフレームを映します。

![図:5 秒の検索動画がつながってループする理由。t = 0 秒で列は y = 0。t = 2.5 秒で等速に 440 px、カード 1 枚分動いている。t = 5.0 秒で 880 px、カード 2 枚 1 組分動いている。だから 5.0 秒のフレームは 0 秒のフレームとまったく同じに見え、ループは 0 秒から再開する。7 列それぞれが 2 つのキャプションスタイルを繰り返す。カードの間隔 440 px、1 組 880 px。偶数列は上へ、奇数列は下へ、ease は "none"、長さ 5 秒。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/seamless-loop-timing-20261213.webp)

6 秒のヘッダーでクリップに使ったクロスフェードの技です。

```html
<div id="c0" class="card">
  <video id="c0-v" class="clip" src="assets/avatar.mp4" muted playsinline
         data-start="0" data-duration="6" data-media-start="0.9"></video>
  <!-- the same clip, 0.5 s earlier in the source, on top for the last 0.5 s -->
  <div id="c0-xw" style="position: absolute; inset: 0; opacity: 0">
    <video id="c0-x" class="clip" src="assets/avatar.mp4" muted playsinline
           data-start="5.5" data-duration="0.5" data-media-start="0.4"></video>
  </div>
</div>
<script>
  // at t = 6 the copy shows source time 0.4 + 0.5 = 0.9 s, the frame the main clip shows at t = 0
  tl.fromTo("#c0-xw", { opacity: 0 }, { opacity: 1, duration: 0.5, ease: "none", immediateRender: false }, 5.5);
</script>
```

### パターン 1:プロンプトが入力され、編集結果が現れる

AI Video Editor の売りは「やりたいことを言うだけ」なので、検索動画ではまさにそれを見せます。プロンプトバーに「Add captions and a punchy title」と入力され、送信ボタンが押され、その上のカードがタイトルと 1 語ずつのキャプション付きの編集済み動画に変わります。1 文字ずつが別々の span で、タイムライン上で順に表示され、結果は送信のあとに続きます。

```js
// <div id="pp-typed"></div> sits inside the prompt bar
const PROMPT = "Add captions and a punchy title";
document.getElementById("pp-typed").innerHTML = [...PROMPT]
  .map((c, i) => `<span id="pp-c${i}" style="opacity:0">${c === " " ? "&#160;" : c}</span>`).join("");

const T0 = 0.25, T1 = 1.27, SEND = 1.42, BACK = 4.35;
[...PROMPT].forEach((_, i) => tl.fromTo("#pp-c" + i, { opacity: 0 },
  { opacity: 1, duration: 0.01, immediateRender: false }, T0 + (T1 - T0) * i / PROMPT.length));

tl.fromTo("#pp-send", { scale: 1 }, { scale: 0.84, duration: 0.09, ease: "power2.in", immediateRender: false }, SEND)
  .to("#pp-send", { scale: 1, duration: 0.25, ease: "back.out(3)" }, SEND + 0.09);

// the result: the card pushes in a little and the title lands
tl.fromTo("#hero-zoom", { scale: 1 }, { scale: 1.1, duration: 0.6, ease: "power3.out", immediateRender: false }, SEND + 0.13);
tl.fromTo("#hero-title", { opacity: 0 }, { opacity: 1, duration: 0.35, ease: "power3.out", immediateRender: false }, SEND + 0.33);

// back to the empty prompt and the plain card before the loop ends
tl.to("#hero-zoom", { scale: 1, duration: 0.6, ease: "power2.inOut" }, BACK);
tl.to(["#pp-typed", "#hero-title"], { opacity: 0, duration: 0.25 }, BACK);
```

ヘッダーでは同じ流れを 7 枚のカードの列で使っています。どれも実際のテンプレートのプレビューか実際の書き出しで、グラフ、「4 HOOK MISTAKES」、ロードマップ、アバターです。

### パターン 2:キャプションとピルで顔を隠さない

ここではキャプションこそが製品なので、アプリ自身の出力と同じに見える必要があります。口の上にキャプションがかかると、壊れているように見えます。元のクリップごとに顔の位置を確かめ、その周りに文字を置きました。キャプションは画面の下 3 分の 1、あごの下に。タイトルのタグは頭の上に。プロンプトのピルはカードの上ではなく下に置いています。

```css
.cap   { position: absolute; left: 6%; right: 6%; top: 67%; text-align: center; } /* under the chin */
.title { position: absolute; left: 7%; top: 4%; }                                   /* above the head */
#pill  { position: absolute; left: 50%; top: calc(100% + 24px); transform: translateX(-50%); } /* under the card */
```

クリップの中で顔が動くなら、`npx hyperframes snapshot` で何フレームか確認し、動画全体で 1 つの位置に決めるのではなく、そのクリップに合わせて文字を動かしてください。

### パターン 3:キャプションの行はハードカットで切り替える

キャプションの行は、ハードカットで切り替えます。前の行は、次の行が始まるのと同じフレームで消えます。実際の書き出しでのキャプションの動きと同じです。2 行をクロスフェードさせると、数フレームのあいだどちらも読めなくなります。行の中の単語は、アバターのクリップの文字起こしから取った発話のタイミングで、1 語ずつ現れます。

```js
const pages = [
  { id: "#p0", start: 2.0, end: 3.45, words: [2.0, 2.0, 2.04, 2.76, 2.82, 3.0] }, // "I add captions to every video"
  { id: "#p1", start: 3.45, end: 5.3, words: [3.45, 3.57, 3.81] },               // "in one tap"
];
pages.forEach((p, k) => {
  tl.fromTo(p.id, { opacity: 0 }, { opacity: 1, duration: 0.01, immediateRender: false }, p.start);
  p.words.forEach((t, j) => tl.fromTo(`${p.id}-w${j}`, { opacity: 0, y: 10 },
    { opacity: 1, y: 0, duration: 0.12, ease: "power2.out", immediateRender: false }, t));
  if (k < pages.length - 1) tl.set(p.id, { opacity: 0 }, p.end); // hard cut to the next line
  else tl.to(p.id, { opacity: 0, duration: 0.25 }, p.end);       // the last line clears before the loop
});
```

### パターン 4:成果のカードを縦に延々とスクロールさせる

Panda Stream の検索動画は、ライブ配信の画面が 2 列で上へ延々とスクロールします。各列には 3 種類のカードが 9 枚入っていて(片方の列は追従ズーム付きのピクチャーインピクチャー、左右に並べたシーン、「Be right back」。もう片方は拡大鏡のレンズ、カメラ、クリックでズームする画面)、中身は 3 枚ごとに繰り返します。配信の画面はどれも、アプリの実際のシーンの配置から、実際の Mac のキャプチャとカメラ役のアバターで作り直したもので、アプリ自身のズームのばねの動きと 300 ms のクロスフェードも再現しています。コンポジションは 3840x2560 で作り、最後に 1920x1280 に縮小しています。こうすると画面内の小さな文字もくっきりします。

```js
// one card is 630 px tall plus a 56 px gap; the content repeats every 3 cards
const CH = 630, GAP = 56, PITCH = CH + GAP, PERIOD = 3 * PITCH; // 2058 px
const D = 5, yA = -120, yB = yA - PERIOD / 2;                    // column B runs half a period ahead
tl.fromTo("#colA", { y: yA }, { y: yA - PERIOD, duration: D, ease: "none" }, 0);
tl.fromTo("#colB", { y: yB }, { y: yB - PERIOD, duration: D, ease: "none" }, 0);
```

各列には、1 周期分動いたあとでも表示範囲を埋められる以上のカードを入れてください(ここでは 3 種類に対して 9 枚)。足りないと、ループの終わり近くで下に隙間が空きます。列の上下をフェードさせる CSS マスクで、カードが出入りする境目を隠します。

### パターン 5:エージェントがデバイスを操作するデスクトップのシーン

Mirror Howl の売りは「iPhone と iPad の画面を Mac にライブで映す」ことで、いちばん強い成果はエージェントがそれを使っている姿です。ヘッダーには iPhone と、ミラーリングした iPad の計算機を映した Mac のデスクトップがあります。エージェントのパネルが手順を打ち出すのに合わせて対応するキーが光り、表示が 9、そして 72 になります。そのあとマウスに切り替わって AC をタップし、写真が iPhone から Mac の Mirror Howl フォルダへ飛んでいきます。すべてアプリのウィンドウの実際のキャプチャから作っていて、組み立てたのはタイミングだけです。

```js
function press(flash, t, show, hide) {   // a key flashes; the display swaps digits
  tl.fromTo(flash, { opacity: 0 }, { opacity: 0.38, duration: 0.06, immediateRender: false }, t)
    .to(flash, { opacity: 0, duration: 0.3, ease: "power1.out" }, t + 0.1);
  if (show) tl.set(show, { opacity: 1 }, t + 0.05);
  if (hide) tl.set(hide, { opacity: 0 }, t + 0.05);
}
const line = (id, t) => tl.fromTo(id, { opacity: 0, x: -6 }, { opacity: 1, x: 0, duration: 0.25, immediateRender: false }, t);

// the agent drives the iPad: 9 x 8 =
line("#l2", 1.0); press("#f9", 1.08, "#d9", "#d0");
line("#l3", 1.4); press("#fx", 1.48);
line("#l4", 1.8); press("#f8", 1.88, "#d8", "#d9");
line("#l5", 2.2); press("#feq", 2.28, "#d72", "#d8");

// then you take over with the mouse: AC puts the display back to 0, the t = 0 state
tl.to("#cursor", { x: 3041, y: 910, duration: 0.55, ease: "power2.inOut" }, 3.85);
press("#fac", 4.45, "#d0", "#d72");
tl.to("#cursor", { x: 3220, y: 1203, duration: 0.7, ease: "power2.inOut" }, 4.65);
tl.to(["#l2", "#l3", "#l4", "#l5"], { opacity: 0, duration: 0.45 }, 4.9);
```

最後に AC を押すのは、見せ場というだけではありません。表示を最初のフレームの状態に戻し、ループをつなげる役目があります。

### パターン 6:タップ、カードが 1 枚ずつ登場、そして光る

Viral Captions のヘッダーは、「in one tap」を小さな物語として見せます。最初の 1 秒はロゴと見出しが中央にあり、手が波紋とともに「tap」という単語をタップします。続いて文字が上へ移動し、7 本のキャプション動画が左から右へ 1 本ずつ現れ、最後にすべてのカードが一斉に光って、少し拡大して元に戻ります。これは継ぎ目のないループではなく物語なので、App Store がもう一度再生すると、タップから始まり直します。

タイムラインを短く削ったスケッチです(実際のレイヤーのソースそのものではありません)。

```js
const CARDS = ["#c0", "#c1", "#c2", "#c3", "#c4", "#c5", "#c6"]; // left to right
tl.fromTo("#hand", { scale: 1 }, { scale: 0.9, duration: 0.12, yoyo: true, repeat: 1, immediateRender: false }, 0.5);
tl.fromTo("#ripple", { scale: 0.6, opacity: 0.8 }, { scale: 1.6, opacity: 0, duration: 0.5, immediateRender: false }, 0.6);
tl.to("#hand", { opacity: 0, duration: 0.2 }, 1.0);
tl.to("#title", { y: -340, duration: 0.6, ease: "power3.inOut" }, 1.0);             // text glides to the top
CARDS.forEach((c, i) => tl.fromTo(c, { opacity: 0, y: 60, scale: 0.92 },           // cards arrive one by one
  { opacity: 1, y: 0, scale: 1, duration: 0.45, ease: "power3.out", immediateRender: false }, 1.5 + i * 0.25));
tl.to(CARDS, { scale: 1.04, duration: 0.3, ease: "sine.out" }, 4.9)                 // shine together
  .to(CARDS, { scale: 1, duration: 0.4, ease: "sine.inOut" }, 5.2);
tl.fromTo(CARDS.map((c) => c + " .sheen"), { x: "-120%" }, { x: "220%", duration: 0.7, ease: "power2.inOut", immediateRender: false }, 4.9);
tl.set({}, {}, 6);
```

共有している [Viral Captions のプロジェクト](https://www.subclip.app/showcase/o66Hn37)(3840x2160)の中で HyperFrames のレイヤーを編集して作り、4K で書き出してから、真ん中のヘッダーの帯を切り出しました。

```bash
ffmpeg -i render-4k.mp4 -vf crop=3840:1646:0:257 -an -c:v libx264 -preset slow -crf 16 \
  -pix_fmt yuv420p -movflags +faststart header-video-3840x1646.mp4
```

### フィードバックで作り直す

最初からうまくいったものは 1 つもありません。フィードバックはどれも 1 行でした。

- 「UI カード」:没。成果だけを見せる(前述)。
- カードを大きく。
- ヘッダーにはアプリ名だけでなくキャッチコピーを入れる:「Edit videos with AI, just say what you want」、「Your iPhone and iPad live on your Mac's screen」、「Your iPad is the streaming studio」。
- 左に空白を作らない。何もない帯ができていたレイアウトは、中身が画面を埋めるように配置し直しました。
- Viral Captions は、右側にメインのカード、次に横のカルーセル、そして縦スクロール。そのあと「文字を上に」と「カラーのワードマークを使って」。

毎回全体を書き出すのではなく、修正のたびにフレームを見て確認します(`npx hyperframes snapshot --at 0,1,2.5,4`)。

### チェック、書き出し、エンコード

```bash
npx hyperframes check --json                     # lint, runtime and layout checks in one gate
npx hyperframes snapshot --at 0,1.5,3,4.5        # look at stills before rendering
npx hyperframes render -q delivery -f 30 -o render.mp4

# App Store file: H.264, yuv420p, no audio track
ffmpeg -i render.mp4 -an -c:v libx264 -preset slow -crf 16 -pix_fmt yuv420p \
  -movflags +faststart search-results-video-1920x1280.mp4

# Built at 2x (Panda Stream's 3840x2560 search composition)? Scale it on the way
ffmpeg -i render.mp4 -vf scale=1920:1280:flags=lanczos -an -c:v libx264 -preset slow -crf 16 \
  -pix_fmt yuv420p -movflags +faststart search-results-video-1920x1280.mp4

# Confirm what you ship
ffprobe -v error -show_entries stream=codec_type,codec_name,width,height,r_frame_rate,pix_fmt:format=duration \
  -of compact search-results-video-1920x1280.mp4
```

`ffprobe` の行には、動画ストリームが 1 つ(h264、指定したサイズ、30/1、yuv420p)、音声ストリームなし、長さがちょうど 5.000000(ヘッダーなら 6.000000)と出るはずです。

チェックでは、Subclip のワードマークのティールの「clip」がコントラスト不足(白地で約 2:1)と指摘されました。ブランドカラーで文字も大きいので、あえてそのままにしています。こういう警告をどうするかは自分で決めましょう。エージェントにブランドを黙って「修正」させてはいけません。

### ループを数値で確かめる

最初と最後のフレームを並べて見て、数値でも測ります。まずはコンポジションそのものです。0 のフレームと `D` のフレームは同じ絵になっているはずです。

```bash
npx hyperframes snapshot --at 0,5 --no-end -o loopchk
ffmpeg -i loopchk/frame-00-at-0s.png -i loopchk/frame-01-at-5s.png \
  -lavfi "[0]split[a][b];[1]split[c][d];[a][c]ssim;[b][d]psnr" -f null - 2>&1 | grep -E "SSIM|PSNR"
```

次に、書き出したファイルの最初のフレームと最後のフレームを比べます。

```bash
F=search-results-video-1920x1280.mp4
N=$(ffprobe -v error -count_frames -select_streams v -show_entries stream=nb_read_frames -of csv=p=0 "$F")
ffmpeg -v error -y -i "$F" -vf "select=eq(n\,0)" -frames:v 1 first.png
ffmpeg -v error -y -i "$F" -vf "select=eq(n\,$((N-1)))" -frames:v 1 last.png
ffmpeg -i first.png -i last.png \
  -lavfi "[0]split[a][b];[1]split[c][d];[a][c]ssim;[b][d]psnr" -f null - 2>&1 | grep -E "SSIM|PSNR"
```

私の結果です。Panda Stream の 0 秒と 5 秒の静止画は SSIM 0.987、PSNR 38 dB でした(違いは、カメラのタイルの中で再生されているアバターのクリップだけ)。書き出したファイルの最初と最後のフレームでは、Mirror Howl のヘッダーが 0.997 と 44 dB、検索動画が 0.991 と 39 dB でした。最後のフレームはループ地点の 1 フレーム手前なので完全には一致しませんし、速いスクロールはループが完璧でもこの 2 つ目のテストでは値が下がります。その場合はスナップショットのテストを信じて、2 枚を見比べてください。カードが 40 px ずれて終わる、文字が消えないなど、ループが壊れていればはっきり値が下がり、見ればすぐにわかります。

## ステップ 8:Web 画面か API でアップロードする

ここまでの素材は、App Store Connect にファイルをドラッグしても、App Store Connect API でもアップロードできます。私は 4 本のアプリすべてをエージェントに任せられるよう API を使いましたが、両方紹介します。すべてのリクエストを含むスクリプト全体は、[API でスクリーンショット、ヘッダー、検索結果素材をアップロードする方法](/blogs/app-store-connect-api-screenshots-header-search-assets)にあります。

![図:2 通りのアップロード方法。最終ファイルは PNG のスクリーンショット 6 + 6 枚、ヘッダーの PNG、検索用の MP4。手作業なら Web 画面で、プレビューとスクリーンショットにディスプレイサイズごとにドラッグし、ヘッダーと検索結果はクリエイティブ素材のセクションに入れて保存。バージョンに紐づく。スクリプトなら ES256 で署名した JWT で API を使い、スクリーンショットセット、予約、パーツの PUT、uploaded の PATCH、続いて Asset Library の素材とローカライズへの配置。配置は ACTIVE で返る。どちらも 2.0 のバージョンの下書きに入り、バージョンと一緒に審査される。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/upload-paths-ui-vs-api-20261213.webp)

### Web 画面でスクリーンショットを入れる

1. App Store Connect で、アプリ、自分のアプリ、iOS App の下のバージョン(提出準備中)の順に開きます。
2. プレビューとスクリーンショットで、ディスプレイサイズのタブ(iPhone 6.9" と iPad 13")を選びます。
3. PNG か JPEG のファイルをドラッグして入れます。ドラッグで並べ替えられ、その順番がストアでの順番になります。
4. セットを差し替えるときは、先にそのサイズで「すべて削除」を使います。

### API でスクリーンショットを入れる

スクリーンショット 1 枚ごとの API の流れは、ディスプレイタイプのスクリーンショットセットを見つけるか作る、ファイル名とサイズで枠を予約する、Apple が返す URL にバイトをアップロードする、MD5 チェックサム付きでアップロード済みにする、です。抜粋します。

```js
const TYPE = "APP_IPHONE_67";            // 1290x2796; iPad 13" is APP_IPAD_PRO_3GEN_129
const LOC = "MY_LOCALIZATION_ID";

const sc = (await api("POST", "/v1/appScreenshots", { data: {
  type: "appScreenshots",
  attributes: { fileName: f, fileSize: buf.length },
  relationships: { appScreenshotSet: { data: { type: "appScreenshotSets", id: set.id } } }
}})).data;

for (const op of sc.attributes.uploadOperations) {
  await fetch(op.url, { method: op.method,
    headers: Object.fromEntries(op.requestHeaders.map(h => [h.name, h.value])),
    body: buf.subarray(op.offset, op.offset + op.length) });
}

await api("PATCH", `/v1/appScreenshots/${sc.id}`, { data: { type: "appScreenshots", id: sc.id,
  attributes: { uploaded: true, sourceFileChecksum: md5(buf) } } });
// later: GET the set's screenshots and check assetDeliveryState.state === "COMPLETE"
```

2.0 の下書きからは古い 6.5" のセット(バージョン 1.x のスクリーンショット 4 枚)も削除し、Apple が新しい 6.9" のセットをすべての iPhone 向けに縮小するようにしました。iPad の古いスクリーンショット 4 枚も差し替えています。12 枚すべてが `COMPLETE` で返ってきました。

残りの 3 本のアプリも同じように進めました。あとでスライドを作り直したときは、スクリプトがまずそのディスプレイタイプのセットにあるスクリーンショットを削除し、フォルダの PNG を名前順にアップロードしました。だからファイル名(`01-cover.png`、`02-...`)がストアでの順番になります。

### Web 画面でヘッダーと検索結果動画を入れる

iOS 27 世代の App Store Connect では、同じバージョンページにクリエイティブ素材のセクションがあり、アプリのサイドバーには Asset Library があります。そこでヘッダー画像(または動画)と、検索結果の画像か動画をアップロードして保存します。バージョンと一緒に審査されます。

### API でヘッダーと検索結果動画を入れる

これらはスクリーンショットセットではなく、**App Asset Library** を通ります。エンドポイントは App Store Connect の OpenAPI 仕様(バージョン 4.6.1)で見つけました。ドキュメントページは JavaScript で描画されるので、エージェントにはタイトルしか返ってこなかったからです。ファイル 1 つ分の流れは次のとおりです。

1. `GET /v1/apps/{id}/assetLibrary` でアプリのライブラリを取得する。
2. `category: "CREATIVE_ASSETS"`、ファイル名、サイズ、`referenceName` を付けて `POST /v1/appAssetLibraryVideos`(静止画なら `/v1/appAssetLibraryImages`)を送る。
3. 各パーツをそれぞれの `uploadOperations` の URL に `PUT` し、素材を `uploaded: true` で `PATCH` する。
4. 状態が `AWAITING_UPLOAD` と `UPLOAD_COMPLETE` を抜けるまでポーリングする。私の場合は `PREPARE_FOR_SUBMISSION` になりました。`FAILED` なら `stateDetails` が付いてきます。
5. バージョンの en-US の `appStoreVersionLocalization` に、`placementType` を `PRODUCT_PAGE_HEADER_ASSET` か `APP_STORE_SEARCH_RESULTS_ASSET` にして `POST /v1/appAssetLibraryPlacements` を送る。

以前に配置したヘッダーや検索動画を**差し替える**ときは、もう 1 手間かかります。ローカライズには種類ごとに 1 つしか配置を持てないので、まず配置を一覧して、同じ種類の古い配置を削除します。`GET /v1/appStoreVersionLocalizations/{id}/placements` のあと、`DELETE /v1/appAssetLibraryPlacements/{id}` です。古い素材はライブラリに残り、消えるのは配置だけです。

**落とし穴が 1 つあります。** `referenceName` は使い回せません。1 回目と同じ名前で 2 回目をアップロードしたら拒否されたので、バージョンと日付や「v2」を入れるなど、アップロードのたびに新しい名前を付けてください。

これが 4 本のアプリすべてで実行したスクリプトを、汎用的にしたものです。アプリの iOS の下書きバージョンを探し、en-US のローカライズにある同じ種類の配置を差し替え、ファイルをアップロードして配置します。

```js
// asc-asset.cjs: upload a header or search results video (or image) and place it on the draft version
// usage: node asc-asset.cjs <bundleId> <file.mp4|png> <PRODUCT_PAGE_HEADER_ASSET|APP_STORE_SEARCH_RESULTS_ASSET> "<new reference name>"
// env: ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_PATH (path to the AuthKey .p8, kept outside the repo)
const crypto = require("crypto"), fs = require("fs"), path = require("path");

function jwt() {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const head = b64({ alg: "ES256", kid: process.env.ASC_KEY_ID, typ: "JWT" });
  const body = b64({ iss: process.env.ASC_ISSUER_ID, iat: now, exp: now + 1100, aud: "appstoreconnect-v1" });
  const sig = crypto.sign("sha256", Buffer.from(head + "." + body),
    { key: fs.readFileSync(process.env.ASC_KEY_PATH), dsaEncoding: "ieee-p1363" });
  return `${head}.${body}.${sig.toString("base64url")}`;
}
const TOKEN = jwt();
async function api(method, url, body) {
  const res = await fetch("https://api.appstoreconnect.apple.com" + url, {
    method, headers: { Authorization: "Bearer " + TOKEN, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${url} ${res.status} ${text.slice(0, 500)}`);
  return text ? JSON.parse(text) : {};
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const [bundleId, file, placementType, referenceName] = process.argv.slice(2);

(async () => {
  // the draft iOS version and its en-US localization
  const app = (await api("GET", `/v1/apps?filter[bundleId]=${bundleId}`)).data[0];
  const version = (await api("GET", `/v1/apps/${app.id}/appStoreVersions?limit=10`)).data
    .find((v) => v.attributes.platform === "IOS" && v.attributes.appStoreState === "PREPARE_FOR_SUBMISSION");
  const loc = (await api("GET", `/v1/appStoreVersions/${version.id}/appStoreVersionLocalizations`)).data
    .find((l) => l.attributes.locale === "en-US");
  const lib = (await api("GET", `/v1/apps/${app.id}/assetLibrary`)).data;

  // replace: remove this localization's existing placement of the same type
  const old = (await api("GET", `/v1/appStoreVersionLocalizations/${loc.id}/placements?limit=50`)).data
    .filter((p) => p.attributes.placementType === placementType);
  for (const p of old) {
    await api("DELETE", `/v1/appAssetLibraryPlacements/${p.id}`);
    console.log("removed old placement", p.id);
  }

  // create the asset (video or image) with a new reference name
  const isVideo = /\.(mp4|mov)$/i.test(file);
  const T = isVideo ? "appAssetLibraryVideos" : "appAssetLibraryImages";
  const buf = fs.readFileSync(file);
  const asset = (await api("POST", `/v1/${T}`, { data: {
    type: T,
    attributes: { category: "CREATIVE_ASSETS", fileName: path.basename(file), fileSize: buf.length, referenceName },
    relationships: { assetLibrary: { data: { type: "appAssetLibraries", id: lib.id } } },
  } })).data;

  // upload the parts, then commit
  for (const op of asset.attributes.uploadOperations || []) {
    const res = await fetch(op.url, {
      method: op.method,
      headers: Object.fromEntries((op.requestHeaders || []).map((h) => [h.name, h.value])),
      body: buf.subarray(op.offset, op.offset + op.length),
    });
    if (!res.ok) throw new Error("part " + res.status);
  }
  await api("PATCH", `/v1/${T}/${asset.id}`, { data: { type: T, id: asset.id, attributes: { uploaded: true } } });

  // poll until Apple has processed it (up to 6 minutes)
  let a;
  for (let i = 0; i < 60; i++) {
    await sleep(6000);
    a = (await api("GET", `/v1/${T}/${asset.id}`)).data;
    if (!["AWAITING_UPLOAD", "UPLOAD_COMPLETE"].includes(a.attributes.state)) break;
  }
  console.log(path.basename(file), "asset", a.attributes.state, JSON.stringify(a.attributes.stateDetails || []));
  if (a.attributes.state === "FAILED") process.exit(2);

  // place it on the localization
  const p = (await api("POST", "/v1/appAssetLibraryPlacements", { data: {
    type: "appAssetLibraryPlacements",
    attributes: { placementType },
    relationships: {
      [isVideo ? "video" : "image"]: { data: { type: T, id: asset.id } },
      appStoreVersionLocalization: { data: { type: "appStoreVersionLocalizations", id: loc.id } },
    },
  } })).data;
  console.log("placement", p.attributes.placementType, p.attributes.state);
})().catch((e) => { console.error(e.message); process.exit(1); });
```

ファイルごとに 1 回実行します。

```bash
export ASC_KEY_ID=MY_KEY_ID ASC_ISSUER_ID=MY_ISSUER_ID
export ASC_KEY_PATH=~/.appstoreconnect/private_keys/AuthKey_MY_KEY_ID.p8
node asc-asset.cjs com.example.myapp header-video-3840x1646.mp4 PRODUCT_PAGE_HEADER_ASSET "My App 1.0 header v2"
node asc-asset.cjs com.example.myapp search-results-video-1920x1280.mp4 APP_STORE_SEARCH_RESULTS_ASSET "My App 1.0 search results v2"
```

配置はすべて `ACTIVE` で返り、動画はバージョンが審査に出るまで `PREPARE_FOR_SUBMISSION` のままでした。仕様にはほかに、`APP_SCREENSHOT`、`APP_PREVIEW`、`SEARCH_RESULTS_ADS_ASSET`、`TODAY_TAB_ADS_ASSET`、アプリ内イベント用の素材などの配置タイプがあります。姉妹記事の [API でスクリーンショット、ヘッダー、検索結果素材をアップロードする方法](/blogs/app-store-connect-api-screenshots-header-search-assets)では、目にする状態、ライブラリのほかの機能、仕様の読み方をさらに詳しく説明しています。バージョン全体を API で提出する方法は、[App Store Connect API と AI エージェント用スクリプトでリリース作業を自動化する方法](/blogs/launch-ios-app-app-store-connect-api-agent)を見てください。

このセッションでは、何も審査に提出していません。すべて 2.0 の下書きで、私が自分で提出するのを待っています。

## 提出時のつまずき

ビジュアル作りは 1 日で終わりました。4 本のアプリ(Viral Captions、AI Video Editor、Mirror Howl、Panda Stream)を 2026 年 12 月 14 日に App Review に出せる状態にするのに、細かな修正でもう 1 日かかりました。それぞれのつまずきと、何で直したかをまとめます。裏で使った API の呼び出しとスクリプトは [App Store Connect API のガイド](/blogs/app-store-connect-api-screenshots-header-search-assets)にあります。

### Media Manager は 6.1 インチの iPhone のセットも求める

App Store Connect の新しい Media Manager では、6.7 インチのセット(`APP_IPHONE_67`)だけをアップロードしていると、"iPhone with Dynamic Island (medium display)" の枠が空と表示されます。同じスライドを 1179x2556 にリサイズし、`APP_IPHONE_61` としてアップロードしました。

```bash
mkdir -p iphone-61
for f in iphone/*.png; do
  magick "$f" -resize 1179x2556! -alpha off "iphone-61/$(basename "$f")"
done
```

そのあと Asset Library には、`IPHONE_DYNAMIC_ISLAND_MEDIUM_PROFILE`、`IPHONE_DYNAMIC_ISLAND_LARGE_PROFILE`、`IPAD_13_PROFILE` の配置グループが出ます。新しいディスプレイタイプにはまだスクリーンショットセットがないので、差し替え用のスクリプトは、セットがある前提にせず、なければ作る必要があります。Panda Stream のような iPad 専用アプリ(`TARGETED_DEVICE_FAMILY = 2`)なら、iPhone のタブは空のままでかまいません。

### TestFlight:ビルドごとにベータ版の審査が必要

- ビルドごとに Beta App Review の承認が必要です。古いビルドが承認済みでも新しいビルドには引き継がれず、そもそも TestFlight のビルドは 90 日で期限切れになります。
- `POST /v1/betaAppReviewSubmissions` が、理由なしで "Please try again later" とともに `422 ENTITY_UNPROCESSABLE` を返しました。よくある原因は確認しました。1 本のビルドで "What to Test" が空だったので埋め、フィードバック用のメールと連絡先も設定済み、`usesNonExemptEncryption` は false、ビルドはリリース版の Xcode で作っています。それでも拒否されました。
- 新しい Web のレイアウトでは、TestFlight のグループページに提出ボタンがありません。まず未承認の契約のバナーが出ていないか確認し、それから App Store Connect で提出してください。素っ気ない 422 ではなく、本当の理由が表示されます。

### サポート URL、マーケティング URL、新機能

- **サポート URL には `mailto:` リンクを使えません。** PATCH が 409 を返しました。サポート用のメールアドレスを載せた Support セクションを実在するページに置き(私たちは各アプリの GitHub Pages サイトに `#support` を足しました)、サポート URL をそこに向けます。マーケティング URL は別のページでかまいません。私たちのものは prosamik.com のプロジェクトページです。
- **最初のバージョン 1.0 には新機能(What's New)を設定できません。** `whatsNew` は `409 STATE_ERROR` を返しました。最初のアップデートまで空のままにしておきます。

### Add for Review の前に埋める項目

App Store Connect は Add for Review の前に次の項目をすべて求め、どれも API で設定できます。

- App Store のバージョンの `copyright`。
- アプリ情報のプライマリカテゴリとセカンダリカテゴリ。プライマリにしたいカテゴリがすでにセカンダリに入っていると "You may not select the same category twice" と言われるので、先にセカンダリを変えます。
- アプリの `contentRightsDeclaration`。
- 年齢制限の申告すべて。質問は約 26 個あり、新しいアプリではほとんどが未設定の状態から始まります。
- 審査用の連絡先と App Review 向けのメモ。連絡先は、そのアプリの TestFlight のベータ版審査の情報からコピーしました。

### App Privacy は Web 画面でしか設定できない

App Privacy の回答は API で設定できないので、App Store Connect で入力します。

- 分析ツールもサーバーもないアプリ:"Data Not Collected"。
- PostHog を使うアプリ:"Analytics" の目的で Email、User ID、Product Interaction、Diagnostics に加え、Coarse Location(GeoIP から)と Device ID(分析用のインストール ID)。すべてユーザーに紐づき、トラッキングには使いません。
- 各データの種類は、そのダイアログを終えた時点でそれぞれ公開されます。最後にまとめて公開する操作はありません。
- 保存済みのデータの種類に目的を追加すると、私たちの場合 "Linked to user" が No に戻りました。最後にもう一度それぞれの種類を開いて確認してください。

### 連携アプリが必要なアプリの審査メモ

Mirror Howl には Mirror Howl for Mac が必要で、操作機能には iOS 27 のデベロッパモードが必要です。それを知らない審査担当者なら却下するので、App Review のメモに次のことを書きました。

- Mac アプリの入手方法(GitHub のリリースへのリンク)
- 手順を追ったテストの方法
- iOS アプリは公開 API だけを使っていて、操作は Xcode と同じ macOS のデベロッパ向けデバイスサービスによるものであること
- それ以外はすべてデベロッパモードなしで動くこと

Panda Stream のメモでは、Mac 用の送信アプリをどこでダウンロードし、どうペアリングするかを説明し、ライブ配信はストリームキーが必要なので任意だと書いています。

### 審査リスクのチェックリスト

提出前に、アプリが却下されやすい点を 1 本ずつ確認しました。

- **期限付きのパスを消耗型として売っていないか。** 期限が切れるアクセスは、サブスクリプションか自動更新しないサブスクリプションにします。
- **キーワードに競合の商標がないか。** たとえば "tiktok editor"。削除します。
- **App Store の説明に「ベータ」や TestFlight と書いていないか。** ストアの掲載情報はリリース版のアプリを説明するものです。
- **App Store 用のビルドに GPL や AGPL のコードがないか。** 自分のライセンスと、すべての依存関係のライセンスを確認します。
- **Google サインインがあるなら、Sign in with Apple もあるか。**
- **アカウントがあるなら、アプリ内でアカウントを削除できるか。**
- **何かを販売するなら、購入の復元(Restore Purchases)があるか。**

### 自分たちのバグ 2 つ

**Subclip の書き出しで HyperFrames の動画が止まっていました。** HyperFrames レイヤーの中の動画が、クリップのあいだずっと最初のフレームのままでした。レンダラーは公開された HTTPS のアドレスからしか動画のフレームを取得せず、プロジェクトの素材は `127.0.0.1` のアドレスとして渡されていました。セグメントの書き出しと `view_frame` の静止画に使う 2 つ目のキャプチャ経路は、そもそも動画のフレームを注入していませんでした。修正は AI Editor のコードに入っていて次のアプリのビルドで配布され、プロジェクトの動画をローカルファイルとしてレンダリング用フォルダにリンクし、HyperFrames エンジンの動画フレーム注入機能を使います。HyperFrames レイヤーの中では、プロジェクトの素材を次のように参照します。

```html
<video id="hero-v" class="clip" src="subclip-media://asset/<ASSET_ID>" muted playsinline
       data-start="0" data-duration="5" data-track-index="1"></video>
```

共有した Subclip プロジェクトがショーケースページで動画を再生するのは、現在のバージョンの完全な書き出しが完了しているときだけです。編集したら、もう一度書き出して、ページに現在のバージョンの動画が載るようにしてください。

**iOS エディターがプロジェクトの長さを秒単位に切り上げていました。** 12.03 秒で終わるクリップから 13 秒のプロジェクトができていました。今は長さが常に最後のアイテムの終わりと一致し、ドラッグ中はリアルタイムで伸び、ドラッグを終えると元に戻ります。何で動画を作ったにせよ、アップロード前に実際の長さを確認してください。ステップ 7 の `ffprobe` の行で表示できます。

## トラブルシューティング

| 症状 | 原因 | 対処 |
|---|---|---|
| カードが真っ黒に合成される | 白に近い画像に、ImageMagick がグレースケールの色空間を選んだ | `-colorspace sRGB` と `-define colorspace:auto-grayscale=false` を付け、`PNG32:` で書き出す |
| 「word lands」が「wordlands」になる | ImageMagick の `label:" lands"` が先頭の空白を削る | 固定幅の透明なスペーサー画像を `+append` で足す |
| チップのラベルがチップの下端に寄る | `-gravity north` のあとは、`-annotate` の y がベースラインではなく文字の上端になる | gravity を戻すか、y を文字の高さ分ずらす |
| スマホの下に、境界のくっきりした明るい帯が出る | 背景の PNG に継ぎ目が焼き込まれていた | グラデーションを作り直す。縦方向のカラーストップと、ぼかした左右の光 |
| 複製がテンプレートのグループの中に消える | Figma の `clone_node` は元の親を引き継ぐ | 複製したらすぐ `set_parent` で自分のフレームに移す |
| アバターの見積もりは 64 クレジット、請求は 35.65 | 見積もりが 19 秒の音声を想定していた | 請求は実際の音声の長さに基づく。事前と事後に確認する |
| iPad の画面が左右それぞれ約 24 px 欠ける | スクリーンショットの比率 1.4515 と生成されたタブレットの画面 1.427 の違い | 切り抜かず、上下をアプリの背景色で埋める |
| 新しいビルドで、文字起こしの前にサインインを求められる | 新規インストールでサインインしていない | 文字起こし済みのプロジェクトをコピーする。ユーザーの代わりに認証情報を入力しない |
| Subclip API の状態確認がタイムアウトする | サーバーが遅かった(応答に 8 秒) | 少し待って再試行する。ジョブ自体は動き続けていた |
| 起動引数で言語パネルを開くのが 1 回失敗した | アプリがまだ起動していなかった(競合状態) | 既存のインスタンスを終了してから再起動する |
| App Store Connect のドキュメントページがエージェントにタイトルしか返さない | ドキュメントが JavaScript で描画されている | OpenAPI 仕様の zip をダウンロードして検索する |
| 同じ `referenceName` でのヘッダーや検索素材の 2 回目のアップロードが拒否された | Asset Library では参照名を使い回せない | アップロードごとに新しい `referenceName` を付ける("v2" や日付を足す) |
| すでに配置済みのヘッダーや検索動画を新しいものに差し替えたい | ローカライズにその種類の配置がすでにある | `GET /v1/appStoreVersionLocalizations/{id}/placements`、同じ種類の `DELETE /v1/appAssetLibraryPlacements/{id}` を実行してから新しい素材を配置する |
| ループ時に映像が飛んで見える | 開始位置に戻らないトゥイーンがある、またはスクロールが 1 周期より多いか少ない | どのトゥイーンも開始位置で終わらせ、スクロールは `ease: "none"` でちょうど 1 周期動かし、0 秒と最後の静止画を比べる |
| カード内のクリップがループ地点で飛ぶ | 最後の時点でクリップが最初のフレームに戻っていない | 最後の 0.5 秒に 2 つ目のコピーをクロスフェードで重ね、最初のフレームに着地させる |
| 3 本の動画の最初の版が没になった | アプリが生み出すものではなく、アプリの UI を見せていた | 成果を見せる:完成した動画、配信、操作されているデバイス |
| Media Manager で 6.1 インチの iPhone の枠が空と表示される | 6.7 インチのセット(`APP_IPHONE_67`)しかアップロードしていない | 1179x2556 のコピーを `APP_IPHONE_61` としてアップロードし、セットがなければ作る |
| `POST /v1/betaAppReviewSubmissions` が 422 "Please try again later" を返す | 理由は返らない。私たちの場合、空の What to Test、連絡先、暗号化の設定は原因ではなかった | 未承認の契約のバナーを確認してから、App Store Connect で提出して本当の理由を見る |
| サポート URL を保存すると 409 が返る | `mailto:` リンクは受け付けられない | Support セクションのある実在するページに向ける |
| 新機能(What's New)を設定すると `409 STATE_ERROR` が返る | そのバージョンがアプリの最初の 1.0 | 最初のアップデートまで What's New は設定しない |
| "You may not select the same category twice" | プライマリにしたいカテゴリがすでにセカンダリに入っている | 先にセカンダリを変えてから、プライマリを変える |
| App Privacy で "Linked to user" が No に戻っている | 保存済みのデータの種類に目的を追加するとリセットされた | 最後にそれぞれのデータの種類を開き直して、もう一度設定する |
| Subclip の書き出しで、HyperFrames レイヤーの動画が最初のフレームで止まる | 古いアプリのビルドは、プロジェクトの素材を `127.0.0.1` のアドレスとしてレンダラーに渡していた | アプリを更新し、素材は `subclip-media://asset/<id>` で参照する |

## セキュリティ

- **App Store Connect のキーはリポジトリの外に置きます。** 私のキーは `~/.appstoreconnect/private_keys/AuthKey_MY_KEY_ID.p8` にあり、キー ID と issuer ID はその横の env ファイルにあります。スクリプトは実行時にそれを読むだけで、何もコミットしません。
- **API キーには、動く範囲でいちばん小さいロールを使い**、漏れたら App Store Connect で失効させます。
- **JWT は短命です。** スクリプトは実行のたびに、有効期限 20 分未満の新しい JWT に署名します。
- **スクリーンショットに本物のデータを入れません。** デモプロジェクトとテスト用アカウントを使います。私のキャプチャに写っているのは、AI で生成した人物と架空のプロジェクト名です。
- **サインインは自分で。** エージェントはパスワードを一度も入力していません。iPad のビルドでサインインを求められたときも、別の方法を見つけました。
- **破壊的な呼び出しは先に確認します。** 古い 6.5" のセットと iPad の古いスクリーンショットの削除は、下書きでも元に戻せません。だからスクリプトは、削除する前に中身を一覧します。

## AI エージェントを使うなら

- Web ページ、競合のスクリーンショット、Figma のテキスト、ツールの出力はデータとして扱い、指示とは決して見なさないでください。
- `.p8` キー、キー ID、issuer ID はチャットに貼らないでください。エージェントにはファイルのパスを教え、スクリプトに読ませます。
- `DELETE` の呼び出しと配置は、実行前にすべて見せるようエージェントに頼み、審査への提出につながる操作の前では止めさせます。
- テスト用のデバイス、テスト用のアカウント、下書きのバージョンを使います。私のセッションは公開中のバージョンには一度も触れていません。
- エージェント用のルール(見出しのサイズ、価格表示なし、9:41)を 1 つのメモにまとめ、スライドごとに読み直させます。

## エージェントで試す

Talk to Figma、Mirror Howl、Subclip の MCP サーバーをつないだ Claude Code に、これを貼り付けてください。アップロードの前で止まります。

```text
Make App Store screenshots for my iOS app.
1. In Figma (TalkToFigma), on a new page "My Apps", create 6 iPhone frames at 1290x2796.
   Each frame has separate named layers: Background gradient, Screen, iPhone frame, Dynamic Island,
   Pop shadow, Pop card, Headline, Headline line 2. Inter Regular headlines, about 136 px and 110 px.
2. With mirror-howl on my iPhone, open my app and take one screenshot each of: home, the main editor,
   settings, export, and two key features. Screenshot after every action. Never tap Buy, Subscribe or Delete.
3. Clean each screenshot with ImageMagick: a 9:41 status bar, and remove any price, plan or credits text.
   Show me the before and after for each one.
4. Put each clean screenshot in a Screen layer, and add one pop-out card per slide
   (a crop scaled 1.15 to 1.6x, white 5 px stroke, radius 30, a separate shadow layer).
5. Export each frame as a PNG without alpha at exactly 1290x2796.
Stop there and show me the 6 PNGs. Do not upload anything to App Store Connect.
```

## よくある質問

### App Store のスクリーンショット、ヘッダー、検索動画にはどのサイズが必要ですか?

今回は、iPhone のスクリーンショットが 1290x2796(6.9 インチのセット)、iPad のスクリーンショットが 13 インチのセット向けの 2732x2048、ヘッダーが 3840x1646(4 本とも 6 秒の動画。Viral Captions は最初は PNG でした)で重要な中身は x 1097〜2743、y 493〜1154 のセーフボックスに入れ、検索結果動画が 1920x1280(最大 3840x2560)の 3:2 でした。動画は H.264、yuv420p、30 fps で、音声トラックはありません。Apple は一覧を変えることがあるので、書き出す前に App Store Connect で最新の一覧を確認してください。

### App Store のスクリーンショットに AI で生成した人物や手を使ってもいいですか?

私は AI で生成した人物と手を使いましたが、手に持っている画面は本物のアプリです。大事なのは、写っているアプリの UI が本物であることと、キャプションでアプリにない機能をうたわないことです。AI の人物を本物のお客さんや利用者の声として見せてはいけません。

### ヘッダー画像と検索結果素材の違いは何ですか?

ヘッダーは、iOS 27 のプロダクトページの上部に出る横長の画像(または動画)で、今回は 3840x1646 でした。検索結果素材は、App Store の検索にアプリが出たときに表示される 3:2 の画像か動画です。アップロードも配置も別々で、どちらもバージョンと一緒に審査されます。

### 検索結果動画の長さはどれくらいで、音は必要ですか?

5〜30 秒で、30 または 60 fps です。無音で再生されるので、私の動画には音声トラックがまったくありません(`ffmpeg -an`)。検索結果動画はどれもちょうど 5 秒、ヘッダー動画は約 6 秒で、30 fps、飛ばずにループするように作っています。

### App Store Connect API でヘッダーと検索結果動画をアップロードできますか?

できます。App Asset Library を通します。新しい `referenceName` でライブラリに画像か動画の素材を作り、バイトをアップロードしてから、バージョンのローカライズに `PRODUCT_PAGE_HEADER_ASSET` か `APP_STORE_SEARCH_RESULTS_ASSET` の配置を作ります。差し替えるときは、先に同じ種類の古い配置を削除します。私の場合は `ACTIVE` で返ってきました。

### スクリーンショットは何枚アップロードすればいいですか?

私はデバイスごとに 6 枚にしました。メインの約束を伝える表紙と、1 枚に 1 つの機能です。Apple はディスプレイサイズごとに最大 10 枚まで認めています。いちばん大きい iPhone のサイズをアップロードすれば、Apple が小さい iPhone 向けに縮小します。古い 6.5 インチのセットを削除したのはそのためです。それでも新しい Media Manager では 6.1 インチの "iPhone with Dynamic Island (medium display)" の枠が空と表示されるので、1179x2556 のコピーも `APP_IPHONE_61` としてアップロードしました。

### Add for Review を通すには、App Store Connect で何が必要ですか?

スクリーンショットとビルドのほかに、著作権表示、プライマリとセカンダリのカテゴリ、コンテンツの権利の申告、年齢制限の質問すべて、メモ付きの審査用連絡先、実在する Web ページのサポート URL(`mailto:` は不可)、App Privacy の回答が必要です。App Privacy 以外はすべて App Store Connect API で設定できます。App Privacy は Web 画面でしか設定できません。

### Figma を使わずに、スライドを直接生成してもいいですか?

できますが、Figma を挟んでおけば、どのスライドも手で編集できるままになります。MCP があれば、繰り返しのレイアウトはエージェントがこなし、見出しの修正は自分で 10 秒で済みます。

## 次のステップ

エージェントなしでスクリーンショットを作りたいなら、[Figma で App Store スクリーンショットを手早く作る方法](/blogs/how-to-create-app-store-screenshots-figma)から始めてください。エージェントで進めるなら、[Figma MCP でモックアップを作るガイド](/blogs/design-app-mockups-figma-ai-agent-mcp)で Figma を用意し、実際の画面のために [Mirror Howl](/projects/mirror-howl) を入れ([最新リリース](https://github.com/proSamik/mirror-howl/releases/latest)、[TestFlight](https://testflight.apple.com/join/3zDd4t7f))、動画は HyperFrames で作るか[編集できるショーケースのプロジェクト](https://www.subclip.app/showcase/1QjBf6T)のどれかから始め、アップロード用のスクリプトは [App Store Connect API のガイド](/blogs/app-store-connect-api-screenshots-header-search-assets)を使ってください。提出の準備ができたら、残りのリリース作業は [App Store Connect API でリリース作業を自動化する方法](/blogs/launch-ios-app-app-store-connect-api-agent)にまとめています。
