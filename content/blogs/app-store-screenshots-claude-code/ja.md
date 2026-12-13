---
title: Claude Code で App Store のスクリーンショット、ヘッダー、検索結果動画を作った方法
seoTitle: Claude Code で App Store のスクリーンショット、ヘッダー、動画を作る
description: Claude Code で、App Store のスクリーンショット 12 枚、プロダクトページのヘッダー、検索結果動画を Figma と HyperFrames で作り、Web 画面か API でアップロードするまでの記録です。
category: Apple App Store
publishedAt: 2026-12-13T23:30:00+05:30
updatedAt: 2026-12-13T23:30:00+05:30
order: 177
readTime: 22 min
primaryKeyword: app store screenshot generator
keywords: [app store screenshot generator, app store header image, app store search results video, app store screenshots claude code, figma mcp app store screenshots, app store connect api screenshots, ai app store screenshots, app store product page header, app store screenshot sizes 2026, app store スクリーンショット 作成, app store ヘッダー画像, app store 検索結果 動画, app store スクリーンショット claude code, figma mcp スクリーンショット, AI app store スクリーンショット, app store スクリーンショット サイズ 2026]
related: [app-store-connect-api-screenshots-header-search-assets, how-to-create-app-store-screenshots-figma, design-app-mockups-figma-ai-agent-mcp, ai-agent-test-app-real-iphone-android]
subclipBlurb: Subclip は macOS アプリと MCP ツールを備えた AI 動画エディタです。App Store のスクリーンショットやプレビューに必要な AI の手、人物写真、話すアバター動画を、エージェントが生成できます。
rankizzBlurb: Rankizz は App Store のキーワード順位と、アプリの記事が検索でどう順位を取り、AI 検索に引用されているかを追跡します。新しい掲載情報を公開したあとの確認にぴったりです。
---

Claude Code に 1 つの仕事を任せました。私の iOS アプリ、[Subclip](subclip:inline-viral-captions) の Viral Captions バージョン 2.0 の App Store 掲載素材をまるごと作ることです。iPhone のスクリーンショット 6 枚、iPad のスクリーンショット 6 枚、新しいプロダクトページのヘッダー画像、5 秒の検索結果動画を作り、2.0 の下書きにすべてアップロードするまでです。Claude Code はこれを 1 つのターミナルセッションでやり切りました。MCP サーバー経由の Figma、アプリの実際の画面、AI 画像と話すアバター、ImageMagick、HyperFrames、App Store Connect API を使っています。

この記事は、その作業を順番どおりに、うまくいかなかった部分も含めてまとめたものです。テンプレートではなく自分のアプリの実際の画面を使う「App Store スクリーンショットジェネレーター」がほしくて、クリック作業をエージェントに任せてもいいと思っている個人開発者向けです。必要なのは Mac、Figma、Claude Code(または MCP に対応した別のエージェント)、App Store Connect のアカウントです。

![Viral Captions 2.0 の最終版 iPhone 用 App Store スクリーンショット 6 枚を、白からペリウィンクルへのグラデーションの上に並べたもの。1:Subclip のロゴ、「in one tap」がネイビーの筆記体になった「Add viral captions in one tap」、「Dynamic Captions」のキャプション付きで男性を映した iPhone を持つ手。2:「12 caption styles that keep them watching」と Styles のグリッド、飛び出した Spotlight のカード。3:「Every word perfectly timed」とエディタ、マスタード色のセーターの女性、飛び出したキャプションのタイムライン。4:「Captions in 99 languages」と飛び出した言語チップ。5:「Export in 1080p ready for every feed」と飛び出した書き出し設定のカード(Size 1080x1920、Frame rate 30 fps、Format MP4、Save to Photos)。6:「Make it yours fonts and colors」と飛び出したカラーの行。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/iphone-screenshots-set-20261213.webp)

![図:8 ステップのパイプライン。1 参考(競合のボード)がスタイルを 2 Talk to Figma MCP で Figma デザインに渡し、そこからレイヤーが 3 アプリの実際の画面へ。実際の画面が Screen レイヤーを埋めて 4 クリーンアップ(9:41、価格表示なし)へ。飛び出し用の切り抜きが 5 AI アバターと手へ、その表紙スライドが 6 ヘッダー画像 3840x1646 へ、同じブランドで 7 検索動画 1920x1280・5 秒へ、PNG と MP4 のファイルが 8 Web 画面か API でアップロードへ。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/pipeline-overview-20261213.webp)

## 先に結論

1. 競合のスクリーンショットセットを 5〜10 個 Figma ファイルに集め、真似するスタイルを 1 つ選びます。
2. Talk to Figma MCP サーバーで Claude Code を Figma につなぎ、各スライドを別々のレイヤーで作らせます。背景、画面、デバイスのフレーム、飛び出すカード、見出しです。
3. 実機でアプリの実際の画面を撮ります。おすすめは [Mirror Howl](/projects/mirror-howl) の MCP サーバーです。エージェントが自分でアプリを開き、操作し、スクリーンショットを撮ります。特定の画面を直接開くデバッグ用の起動引数があると速くなります。
4. キャプチャはすべてきれいにします。ステータスバーは 9:41 にし、価格、プラン、クレジットは消します。
5. 人物と手は、真緑のグリーンスクリーンで AI に生成させ、緑を抜いて実際の画面をはめ込みます。
6. 3840x1646 のヘッダー画像と、1920x1280 の検索結果動画(HyperFrames、5 秒、つなぎ目のないループ)を作ります。
7. App Store Connect にファイルをドラッグするか、App Store Connect API でアップロードします。スクリーンショットはスクリーンショットセット、ヘッダーと検索動画は App Asset Library です。

## 使ったもの

| ツール | 今回の役割 |
|---|---|
| Claude Code | エージェント。以下のすべてを 1 つのターミナルセッションから操作 |
| Talk to Figma MCP | オープンソースの Figma プラグインと WebSocket の MCP サーバー。Figma 上ですべてのスライドを作成・編集 |
| Mirror Howl MCP | 実機の iPhone、iPad、Android の画面を扱う私の Mac アプリ兼 MCP サーバー。起動、タップ、スワイプ、スクリーンショット。実際の画面を撮るおすすめの方法 |
| [Subclip MCP](subclip:inline-tools-table) | `generate_ai_media` で、手とタブレットの画像、クリエイターの人物写真、話すアバター動画を生成 |
| HyperFrames | HTML と GSAP を MP4 に書き出す。検索結果動画に使用 |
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

Talk to Figma MCP を使うと、Claude Code が Figma の本物のレイヤーを作って編集できます。フレーム、長方形、テキスト、ローカルファイルからの画像の塗り、複製、親子付け、移動、リサイズ、塗り、線、角丸、名前の変更、削除、書き出しです。Claude はプラグインのチャンネルに参加してドキュメントを読み、My Apps というページに 1290x2796 の iPhone スライド 6 枚と、2732x2048(横向き)の iPad スライド 6 枚を作りました。セットアップは [AI エージェントで Figma のアプリモックアップを作る方法](/blogs/design-app-mockups-figma-ai-agent-mcp)に、デスクトップなしで動かす方法は [Figma MCP サーバーをヘッドレス Linux VPS で動かす方法](/blogs/figma-mcp-server-linux-vps-headless)にまとめています。

![Claude Code が作業を終えたときの Figma の My Apps ページ。上に iPhone のスライド 6 枚が並び、中央にヘッダー画像と検索結果デザインの古い静止画、下に iPad のスライド 6 枚が 2 段で並ぶ。どれも見出しと、Viral Captions の実際の画面を映したデバイスがある。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/figma-my-apps-board-20261213.webp)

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

MCP は強力ですが、限界もあります。先に知っておくと、やり直しがかなり減ります。

- **回転ツールがない。** 傾けたいものは、取り込む前に回転させておく必要があります。
- **`create_text` は Inter だけ。** ウェイトは変えられますが、ほかのフォントは使えません。
- **画像の塗りは 4096 px まで。** 大きい画像は先に縮小します。
- **`move_node` と `set_parent` の座標は、ページではなく親からの相対位置です。**
- **`clone_node` は複製を元の親の中に作ります。** テンプレートのグループ内だと、複製がグループの中に消えてしまいます。複製したらすぐに `set_parent` で外に出しましょう。
- **`parentId` なしの `create_text` は、開いているページに置かれます。**
- **範囲ごとに文字色を変えられない。** 2 色のワードマーク(ネイビー #153591 の「Sub」とティール #26C9D5 の「clip」)は、1 つのグループに入れた 2 つのテキストレイヤーです。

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

スクリーンショットそのものを撮るなら、[Mirror Howl](https://github.com/proSamik/mirror-howl) をおすすめします。実機の iPhone、iPad、Android スマホの画面を共有・操作し、MCP でエージェントに公開する、私のオープンソースの Mac アプリです。つないでおけば、エージェントがキャプチャの流れを自分だけで回せます。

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

## ステップ 6:プロダクトページのヘッダー画像

ヘッダーは、iOS 27 のプロダクトページの上部に出る横長の画像です。私のものは 3840x1646 のアルファなし PNG で(ユニバーサルアプリは PNG のみ)、重要な中身は App Store Connect が示すセーフエリア、x 1097、y 493 から 1646x661 の範囲に収めています。その外側はデバイスによって切れることがあるので、文字とロゴは中央に置きましょう。

載せたもの:

- Subclip のロゴと 2 色のワードマーク。
- 見出し「Add viral captions in one tap」。
- 本物のキャプションスタイルのカード 7 枚の列。中央のカードは幅 560 px。
- 2 つの波紋とともに「tap」という単語をタップする 3D の指差し絵文字(Microsoft の Fluent Emoji、MIT ライセンス)。

![3840x1646 のヘッダー画像を縮小したもの。上部中央に Subclip のロゴとワードマーク、その下に「Add viral captions in one tap」、2 つの波紋とともに「tap」をタップする黄色い 3D の指差し、クリエイターのキャプションスタイルのカード 7 枚の列。キャプションは「building with Subclip」「If your videos」「feel boring」、大きめの中央のカードに「Dynamic Captions」、「moments people REMEMBER」「right captions can」「that already look good feel native」。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/header-asset-20261213.webp)

## ステップ 7:検索結果動画

検索結果素材は、App Store の検索で無音で再生される 3:2 の短い動画です。制限は、最小 1920x1280、最大 3840x2560、5〜30 秒、30 または 60 fps で、セーフエリアは最大サイズで x 836、y 765 から 2168x1030 です。私のものは 1920x1280、30 fps、ちょうど 5.0 秒で、音声トラックはありません。

上にロゴと見出しを置き、その下で本物のキャプションスタイルのカード 7 列の壁が縦にスクロールします。列ごとに上と下へ交互に動きます。壁は CSS マスクで文字の下からフェードインします。ここまでに 3 回作り直しました。右側にメインのカード、次に横のカルーセル、そして縦スクロール。そのあと「文字を上に」と「カラーのワードマークを使って」を直しました。

![検索結果動画の 0 秒、1.25 秒、2.5 秒の 3 フレーム。上部の Subclip のロゴと「Add viral captions in one tap」は固定で、その下のキャプションスタイルのカード 7 列が、列ごとに上と下へ交互に動いている。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/search-video-frames-20261213.webp)

![1920x1280 の検索結果動画の 1 フレーム全体。Subclip のロゴとカラーのワードマーク、大きな黒い文字の「Add viral captions in one tap」、その下に角丸のクリエイターカードが 7 列並ぶ壁。キャプションは「moments people REMEMBER」「Dynamic Captions」「building with Subclip」「right captions can」「normal talking video」「Ive been thinking」「should」などで、見出しの下からフェードインしている。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/search-video-frame-20261213.webp)

### ループがつながって見える理由

ループに継ぎ目がないのは、各列が動画の長さぴったりで、中身のちょうど 1 周期分だけ動くからです。各列はスタイルのペアを繰り返します。カード 1 枚と隙間で 440 px なので、ペアは 880 px。5 秒間、等速で、どの列も 880 px 動きます。だから 5.0 秒のフレームは、0 秒のフレームと同じカードが同じ位置にあります。App Store がループ再生しても、飛びません。

![図:5 秒の検索動画がつながってループする理由。t = 0 秒で列は y = 0。t = 2.5 秒で等速に 440 px、カード 1 枚分動いている。t = 5.0 秒で 880 px、カード 2 枚 1 組分動いている。だから 5.0 秒のフレームは 0 秒のフレームとまったく同じに見え、ループは 0 秒から再開する。7 列それぞれが 2 つのキャプションスタイルを繰り返す。カードの間隔 440 px、1 組 880 px。偶数列は上へ、奇数列は下へ、ease は "none"、長さ 5 秒。](https://cdn.prosamik.com/blogs/app-store-screenshots-claude-code/seamless-loop-timing-20261213.webp)

これを実現している HyperFrames のコンポジションの部分です。

```html
<script>
  // 7 columns, alternating up/down. Each column repeats a pair of styles;
  // in 5 s it moves exactly one pair (SET px), so 5 s matches 0 s.
  const PITCH = 440, SET = 2 * PITCH, COLW = 250, COLGAP = 34, CX = 960;
  const offsets = [120, 300, 40, 220, 360, 80, 260];
  const tl = gsap.timeline({ paused: true });
  for (let i = 0; i < 7; i++) {
    const col = document.getElementById("col" + i);
    const a = col.dataset.a, b = col.dataset.b;
    let html = "";
    for (let k = 0; k < 7; k++) html += `<div class="card"><img src="assets/${k % 2 ? b : a}.jpg" alt="" /></div>`;
    col.innerHTML = html;
    const up = i % 2 === 0;
    gsap.set(col, { left: CX - COLW / 2 + (i - 3) * (COLW + COLGAP), top: 400 - offsets[i] - (up ? 0 : SET) });
    tl.fromTo(col, { y: 0 }, { y: up ? -SET : SET, duration: 5, ease: "none" }, 0);
  }
  window.__timelines = window.__timelines || {};
  window.__timelines["main"] = tl;
</script>
```

ポイントは 2 つです。`ease: "none"`(イージングを付けると端でカードが減速し、継ぎ目が見えます)と、列ごとに 7 枚のカードを入れて、1 組分動いたあとでも列が表示範囲より常に長くなるようにすることです。下に動く列が 1 組分上(`- SET`)から始まるのも、同じ理由です。

チェックして、フレームを見て、書き出します。

```bash
npx hyperframes check --json
npx hyperframes snapshot --at 0,2.5,4.97
npx hyperframes render -q delivery -f 30 -o search-results-video-1920x1280.mp4
```

チェックでは、ワードマークのティールの「clip」がコントラスト不足(白地で約 2:1)と指摘されました。ブランドカラーで文字も大きいので、あえてそのままにしています。こういう警告をどうするかは自分で決めましょう。エージェントにブランドを黙って「修正」させてはいけません。

## ステップ 8:Web 画面か API でアップロードする

ここまでの素材は、App Store Connect にファイルをドラッグしても、App Store Connect API でもアップロードできます。私はエージェントに任せられるよう API を使いましたが、両方紹介します。すべてのリクエストを含むスクリプト全体は、[API でスクリーンショット、ヘッダー、検索結果素材をアップロードする方法](/blogs/app-store-connect-api-screenshots-header-search-assets)にあります。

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

### Web 画面でヘッダーと検索結果動画を入れる

iOS 27 世代の App Store Connect では、同じバージョンページにクリエイティブ素材のセクションがあり、アプリのサイドバーには Asset Library があります。そこでヘッダー画像(または動画)と、検索結果の画像か動画をアップロードして保存します。バージョンと一緒に審査されます。

### API でヘッダーと検索結果動画を入れる

これらはスクリーンショットセットではなく、**App Asset Library** を通ります。エンドポイントは App Store Connect の OpenAPI 仕様(バージョン 4.6.1)で見つけました。ドキュメントページは JavaScript で描画されるので、エージェントにはタイトルしか返ってこなかったからです。流れは次のとおりです。

1. `GET /v1/apps/{id}/assetLibrary` でライブラリを取得する。
2. `category: "CREATIVE_ASSETS"`、ファイル名、サイズを付けて `POST /v1/appAssetLibraryImages`(または `/v1/appAssetLibraryVideos`)を送る。
3. 各 `uploadOperations` の URL にバイトを `PUT` し、`uploaded: true` で `PATCH` する。
4. 状態が `AWAITING_UPLOAD` と `UPLOAD_COMPLETE` を抜けるまでポーリングする(私の場合は `PREPARE_FOR_SUBMISSION` になりました)。
5. `POST /v1/appAssetLibraryPlacements` で、バージョンのローカライズに配置する。

新しいのは配置の呼び出しです。

```js
await api("POST", "/v1/appAssetLibraryPlacements", { data: {
  type: "appAssetLibraryPlacements",
  attributes: { placementType: "PRODUCT_PAGE_HEADER_ASSET" },   // or "APP_STORE_SEARCH_RESULTS_ASSET"
  relationships: {
    image: { data: { type: "appAssetLibraryImages", id: asset.id } },   // "video" for the MP4
    appStoreVersionLocalization: { data: { type: "appStoreVersionLocalizations", id: "MY_LOCALIZATION_ID" } }
  }
}});
```

どちらの配置も `ACTIVE` で返りました。仕様にはほかに、`APP_SCREENSHOT`、`APP_PREVIEW`、`SEARCH_RESULTS_ADS_ASSET`、`TODAY_TAB_ADS_ASSET`、アプリ内イベント用の素材などの配置タイプがあります。バージョン全体を API で提出する方法は、[App Store Connect API と AI エージェント用スクリプトでリリース作業を自動化する方法](/blogs/launch-ios-app-app-store-connect-api-agent)を見てください。

このセッションでは、何も審査に提出していません。すべて 2.0 の下書きで、私が自分で提出するのを待っています。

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

今回は、iPhone のスクリーンショットが 1290x2796(6.9 インチのセット)、iPad のスクリーンショットが 13 インチのセット向けの 2732x2048、ヘッダーが中央にセーフエリアのある 3840x1646 の PNG、検索結果動画が 1920x1280 から 3840x2560 の 3:2 でした。Apple は一覧を変えることがあるので、書き出す前に App Store Connect で最新の一覧を確認してください。

### App Store のスクリーンショットに AI で生成した人物や手を使ってもいいですか?

私は AI で生成した人物と手を使いましたが、手に持っている画面は本物のアプリです。大事なのは、写っているアプリの UI が本物であることと、キャプションでアプリにない機能をうたわないことです。AI の人物を本物のお客さんや利用者の声として見せてはいけません。

### ヘッダー画像と検索結果素材の違いは何ですか?

ヘッダーは、iOS 27 のプロダクトページの上部に出る横長の画像(または動画)で、今回は 3840x1646 でした。検索結果素材は、App Store の検索にアプリが出たときに表示される 3:2 の画像か動画です。アップロードも配置も別々で、どちらもバージョンと一緒に審査されます。

### 検索結果動画の長さはどれくらいで、音は必要ですか?

5〜30 秒で、30 または 60 fps です。検索では無音で再生されるので、私の動画には音声トラックがまったくなく、飛ばずにループするよう、ちょうど 5 秒で作っています。

### App Store Connect API でヘッダーと検索結果動画をアップロードできますか?

できます。App Asset Library を通します。ライブラリに画像か動画の素材を作り、バイトをアップロードしてから、バージョンのローカライズに `PRODUCT_PAGE_HEADER_ASSET` か `APP_STORE_SEARCH_RESULTS_ASSET` の配置を作ります。私の場合は `ACTIVE` で返ってきました。

### スクリーンショットは何枚アップロードすればいいですか?

私はデバイスごとに 6 枚にしました。メインの約束を伝える表紙と、1 枚に 1 つの機能です。Apple はディスプレイサイズごとに最大 10 枚まで認めています。いちばん大きい iPhone のサイズをアップロードすれば、Apple が小さい iPhone 向けに縮小します。古い 6.5 インチのセットを削除したのはそのためです。

### Figma を使わずに、スライドを直接生成してもいいですか?

できますが、Figma を挟んでおけば、どのスライドも手で編集できるままになります。MCP があれば、繰り返しのレイアウトはエージェントがこなし、見出しの修正は自分で 10 秒で済みます。

## 次のステップ

エージェントなしでスクリーンショットを作りたいなら、[Figma で App Store スクリーンショットを手早く作る方法](/blogs/how-to-create-app-store-screenshots-figma)から始めてください。エージェントで進めるなら、[Figma MCP でモックアップを作るガイド](/blogs/design-app-mockups-figma-ai-agent-mcp)で Figma を用意し、実際の画面のために [Mirror Howl](/projects/mirror-howl) を入れ、アップロード用のスクリプトは [App Store Connect API のガイド](/blogs/app-store-connect-api-screenshots-header-search-assets)を使ってください。提出の準備ができたら、残りのリリース作業は [App Store Connect API でリリース作業を自動化する方法](/blogs/launch-ios-app-app-store-connect-api-agent)にまとめています。
