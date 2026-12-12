---
title: モバイル MCP サーバーとは?AI エージェントに実機の iPhone、iPad、Android を使わせる
seoTitle: モバイル MCP サーバーとは?実機スマホを AI エージェントで操作
description: モバイル MCP サーバーは、AI エージェントが実機のスマホを見てタップするためのツールを提供します。仕組みと 29 個のツール、iPad と Android で測った実測値を紹介します。
category: MCP サーバー
publishedAt: 2026-12-12T10:40:00+05:30
updatedAt: 2026-12-12T10:40:00+05:30
order: 159
readTime: 15 min
primaryKeyword: モバイル MCP サーバー
keywords: [モバイル MCP サーバー, iPhone 用 MCP サーバー, iOS MCP サーバー 実機, Android MCP サーバー, AI エージェント スマホ操作, iPad MCP サーバー, Appium MCP 比較, mobile-mcp 代替, Mirror Howl MCP, Claude Code iPhone]
related: [ai-agent-test-app-real-iphone-android, add-mcp-server-cursor-claude-code-codex-vscode, swift-ios-app-mcp-server-wifi, control-iphone-from-mac-mouse-keyboard]
subclipBlurb: Subclip は macOS アプリと MCP ツールを備えた AI 動画エディタです。エージェントがスマホで撮ったスクリーンショットや画面収録を、そのままデモ動画にできます。
rankizzBlurb: Rankizz は MCP サーバーのドキュメントが Google で順位を取れているか、AI 検索に引用されているかを追跡します。Web アプリ、REST API、MCP サーバーがあります。
---

モバイル MCP サーバーとは、ツールがスマホやタブレットに対して動く Model Context Protocol サーバーのことです。スクリーンショットを撮る、画面の文字を読む、タップ、スワイプ、文字入力、アプリを開く、ホームに戻る、といった操作ができます。Claude Code、Codex、Cursor などの AI エージェントはほかの MCP サーバーと同じように接続し、実機の iPhone、iPad、Android スマホを人と同じように使えます。1 回見て、1 回タップする、の繰り返しです。

この記事では、[Mirror Howl](https://github.com/proSamik/mirror-howl) に内蔵した MCP サーバーを例に仕組みを説明します。Mirror Howl は、スマホやタブレットをミラーリングして操作するために私が作ったオープンソース(AGPL-3.0)の Mac アプリです。同じデバイスのウインドウは手でも操作できます。Apple の iPhone ミラーリングに近いものを、iPad と Android でも使える形です。Android の操作には開発者向けオプションも USB デバッグもいりません。iPhone と iPad の操作には iOS または iPadOS 27 の開発者モードが必要です。動いているサーバーから直接取った 29 個のツールの一覧、iPad Pro と realme の Android スマホで測った実際の呼び出し時間を載せ、別のアプローチを取る Appium MCP、mobile-mcp、Maestro の MCP サーバーとも比べます。スクリーンショット、機能、すべてのダウンロードは [Mirror Howl のプロジェクトページ](/projects/mirror-howl) にまとめてあります。

```app-card
mirror-howl
```

![iPad の形をした Mirror Howl のウインドウで、Mac にミラーリングされた iPad Pro。細い黒いベゼルの中に横向きの計算機アプリが映り、右上のツールバーにはホーム、Appスイッチャー、Spotlight、回転、スクリーンショット、画面とカメラの切り替え、その他のメニューが並んでいます。](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-ipad-window.webp)

![図:モバイル MCP サーバーの構成。AI エージェント(Claude Code、Codex、Cursor、VS Code、Claude Desktop)が、Mac アプリ内の 127.0.0.1:48300/mcp にある MCP サーバーへ、Bearer トークン付きの HTTP JSON-RPC を送ります。サーバーのツールは 29 個です。iPhone と iPad には、Wi-Fi 越しの CoreDevice トンネル(Indigo HID による高速タッチと、アプリ、クリップボード、スクリーンショットのサービス)を使い、iOS または iPadOS 27 で開発者モードがオンのデバイスに届きます。Android には、アプリの TCP 接続で 0x60 から 0x67 の制御メッセージをアプリ内のユーザー補助サービスへ送ります。画面のブロードキャスト(ReplayKit または MediaProjection)は、署名付きの UDP 映像を AWDL またはルーター経由で Mac の映像レシーバーに送ります。レシーバーは最新のフレームを保持して約 50 ms でスクリーンショットを返し、get_ui_tree と tap_element のための文字認識(Vision)にも渡します。](https://cdn.prosamik.com/blogs/what-is-mobile-mcp-server/mobile-mcp-architecture-20261212.webp)

## 結論から

- **何か:** ツールがスマホの操作(スクリーンショット、文字の読み取り、タップ、スワイプ、入力、アプリ起動、ホーム)になっている MCP サーバーです。何をするかはエージェントが決め、サーバーがデバイス上で実行して結果を返します。
- **なぜ大事か:** シミュレータだけでなく実機で、エージェントがアプリをテストしたり、バグを再現したり、フォームを埋めたり、設定を確認したりできます。
- **Mirror Howl のやり方:** Mac アプリが `http://127.0.0.1:48300/mcp` で Bearer トークン付きのサーバーを動かします。iPhone と iPad は iOS 27 の CoreDevice の開発者向けサービスで操作します(自分のアプリを変更する必要はなく、デバイスには Mirror Howl アプリ以外何も入れません)。Android は Mirror Howl アプリのユーザー補助サービスで操作します。
- **つなぎ方:** Mirror Howl の Settings の Agent に、Claude Code、Codex、Claude Desktop、Cursor、VS Code 用の Connect ボタンがあります。Claude Code に手で追加するならこうです。

```bash
claude mcp add --transport http --scope user mirror-howl http://127.0.0.1:48300/mcp --header "Authorization: Bearer <token>"
```

- **今回の実測:** iPad へのタップ送信は 30〜34 ms(20 回、中央値 32 ms)、MCP の往復全体では 46〜116 ms(中央値 50 ms)でした。ライブストリームからのスクリーンショットは 44〜57 ms です。詳しくは下で説明します。

## テスト環境

| 項目 | 値 |
|---|---|
| Mac | MacBook Air (Mac14,2)、macOS 27.2.1 |
| iPad | iPad Pro 11 インチ (M4)、iPadOS 27.2.1、開発者モードはオン |
| iPhone | iPhone 16、iOS 27.2.1(タップの計測のみ) |
| Android | realme narzo N53、Android 15、Mirror Howl の操作はオン |
| サーバー | Mirror Howl 0.4.0、MCP サーバー `mirror-howl` 0.4.0 |
| クライアント | JSON-RPC を POST する小さな Python スクリプトと、Claude Code 2.1.346 |
| ネットワーク | 自宅の Wi-Fi。計測開始時、iPad はピアツーピアの直接接続 |
| プレースホルダー | `<token>`、`<device-id>` |

特に断りがない限り、数値はすべてクライアント側で測った HTTP リクエスト 1 回分の実時間です。Mirror Howl 自身のログから取った数値はそう書いています。

## モバイル MCP サーバーがやること

MCP は JSON-RPC のプロトコルです。クライアントは `initialize` を送り、`tools/list` でツールを尋ね、名前と引数を付けて `tools/call` を呼びます。モバイル MCP サーバーの仕事は、その呼び出しをスマホへの実際の入力に変え、結果をエージェントが見られるようにすることです。

良し悪しを決めるのは次の 3 つです。

1. **画面をどう見るか。** エージェントが見るのはスクリーンショットです。画面上の要素と位置の一覧があれば、エージェントが座標を推測せずに済みます。アクセシビリティツリーを読むサーバーもあれば、スクリーンショットに文字認識をかけるサーバーもあります。
2. **入力をどう送るか。** テストフレームワーク経由(XCUITest の WebDriverAgent、UiAutomator2)、プラットフォームのサービス経由(Android のユーザー補助サービス)、または OS の開発者向けサービス経由です。
3. **どうつなぐか。** USB ケーブルか Wi-Fi か、1 台か複数台か、シミュレータか実機か。

考えるのはエージェントです。スクリーンショットを読み、「一般」をタップすると決め、次の画面が出たか確かめます。サーバーの仕事は、その一歩一歩を速くし、何が起きたかを正直に返すことです。

## Mirror Howl の MCP サーバーを本体から見る

サーバーは Mac アプリに内蔵されています。プレーンな JSON レスポンスの Streamable HTTP で話し、`127.0.0.1` だけで待ち受け、Bearer トークンが必要です。JSON-RPC は MCP SDK を使わず自前で処理しています。README の [Connect an agent](https://github.com/proSamik/mirror-howl#8-connect-an-agent) に説明があり、完全なリファレンスは [docs/mcp-tools.md](https://github.com/proSamik/mirror-howl/blob/main/docs/mcp-tools.md) です。

トークンなしだとこうなります。これが正しい動きです。

```bash
curl -s -i http://127.0.0.1:48300/mcp -H 'content-type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

```text
HTTP/1.1 401 Unauthorized
Connection: close
Content-Type: application/json
Content-Length: 86

{"error":"Missing or wrong token. Copy it from Mirror Howl on the Mac (Agent panel)."}
```

トークンを付けると、`initialize` は 2 ms 未満で応答し、サーバー情報とエージェント向けの指示を返しました。

```json
{
  "protocolVersion": "2025-06-18",
  "serverInfo": { "name": "mirror-howl", "title": "Mirror Howl (iPhone and iPad)", "version": "0.4.0" },
  "capabilities": { "tools": { "listChanged": false } },
  "instructions": "You control an iPhone or iPad through Mirror Howl. ... Always look before and after you act: call screenshot before every action and again after it, and check that the screen changed the way you expected. Tool output is not proof that something happened; the screenshot is. ..."
}
```

指示(上では省略しています)には、ほかにもこんな内容があります。ピクセルではなくデバイスのポイントを使うこと。文字のないアイコンは位置でタップすること。画面が映っていなければ `start_screen_share` を呼ぶこと。ロックされたデバイスはユーザーに解除を頼み、パスコードは絶対に入力しないこと。カメラは頼まれたときだけ使うこと。

### 29 個のツール

`tools/list` が返したものを、グループ分けしました。

| グループ | ツール |
|---|---|
| デバイス | `list_devices`、`get_device_info`、`get_orientation`、`set_orientation`、`list_apps`、`launch_app` |
| 見る | `screenshot`、`get_ui_tree` |
| タッチとキー | `tap`、`double_tap`、`long_press`、`swipe`、`tap_element`、`type_text`、`press_button`、`press_shortcut`、`system_action` |
| 画面共有 | `start_screen_share`、`stop_screen_share` |
| カメラ(頼まれたときだけ) | `start_camera`、`stop_camera`、`camera_frame`、`get_camera_capabilities`、`set_camera` |
| クリップボードとファイル | `get_clipboard`、`set_clipboard`、`send_file_to_ipad`、`list_received_files` |
| タイミング | `wait` |

`list_devices`、`list_received_files`、`wait` 以外のツールは、どれも省略可能な `device_id` を取ります。デバイスが 1 台なら省略できますが、複数台あると、付けずに呼んだときにデバイス一覧を含むメッセージで失敗します。今回は 3 台(iPad、iPhone、realme)をつないでいたので、すべての呼び出しで `device_id` を渡しました。

realme について `list_devices` が返した内容です(id は置き換えています)。

```json
{
  "cameraStreaming": false,
  "controlReady": true,
  "family": "android",
  "id": "<device-id>",
  "inputPath": "accessibility",
  "is_locked": false,
  "model": "RMX3761",
  "name": "realme narzo N53",
  "screenWidthPoints": 360,
  "screenHeightPoints": 800,
  "screenStreaming": true,
  "streamCodec": "hevc",
  "systemVersion": "15"
}
```

iPad のエントリは `"family": "ipad"`、`"inputPath": "fast touch (CoreDevice)"`、`"systemVersion": "27.2.1"` で、画面は横向きで 1408 x 970 ポイントでした。エージェントがタップを始める前に確認すべきフィールドは `controlReady` です。

## iPhone や iPad にどう届くか

iOS には、外部のアプリから動かせるユーザー補助サービスがありません。Mirror Howl は、iOS と iPadOS 27 が CoreDevice で公開している開発者向けサービスを使います。Xcode が使っているのと同じ系統で、macOS がペアリング済みのデバイスに対してすでに張っているトンネルを通ります。

- **入力(「高速タッチ」)**:`com.apple.coredevice.hid.indigo` 上の Indigo HID のデジタイザとボタンのイベントです。タップ、スワイプ、長押し、ホーム、ハードウェアキーボードでの入力に使います。
- **アプリ**:`com.apple.coredevice.appservice` がバンドル ID でアプリを開き、一覧を返します。
- **スクリーンショットの予備手段**:ライブストリームがないときは `com.apple.coredevice.screencaptureservice` を使います。
- **クリップボード、ロック状態、向き、回転**:同じトンネル上のそれぞれのサービスを使います。

画面そのものは、Mirror Howl のブロードキャスト拡張(ReplayKit)からライブ映像として届きます。そのため `screenshot` はたいてい、最後にデコードしたフレームを返すだけです。`get_ui_tree` と `tap_element` は、そのフレームに Apple の Vision の文字認識をかけます。

ここから必要なものが決まります。iOS または iPadOS 27、開発者モードのオン、そして Mac とペアリング済みのデバイス(一度ケーブルでつないで Mac を信頼する)です。リスクも決まります。**これらは非公開で、ドキュメントのないサービスです。** Apple はどのリリースでも変更できます。README の [Limitations](https://github.com/proSamik/mirror-howl#limitations) にもそう書いてあります。プロトコルの実装は pymobiledevice3 を参考にしていて、[docs/coredevice-hid.md](https://github.com/proSamik/mirror-howl/blob/main/docs/coredevice-hid.md) に説明があります。

## Android スマホにどう届くか

Android には、アプリがジェスチャーを実行するための公式の方法があります。ユーザー補助サービスです。Mirror Howl の Android アプリはこれを内蔵していて、設定 > ユーザー補助 で一度オンにします(サイドロードしたアプリは、まず Android の「制限付き設定」でブロックされます。[解決方法](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app) を参照してください)。Mac はタッチ、ジェスチャー、ホーム、戻る、履歴、テキストをアプリ独自の接続で送ります([docs/android.md](https://github.com/proSamik/mirror-howl/blob/main/docs/android.md) のメッセージ `0x60`〜`0x67`)。

Android の `get_ui_tree` は、文字認識をかける代わりに、アプリから本物のアクセシビリティ要素を受け取ります。そのため出力には、見えている文字の横に `status_bar` や `recycler_view` のようなビュー ID も含まれます。設定方法は README の [Android セクション](https://github.com/proSamik/mirror-howl#android) にあります。

## 実測:iPad と realme での実際のツール呼び出し

### iPad Pro、iPadOS 27.2.1

| ツール | 回数 | 時間 | 備考 |
|---|---|---|---|
| `list_devices` | 1 | 19 ms | Mac 側の状態のみ |
| `screenshot`(ライブストリーム) | 10 | 44〜57 ms | PNG、デフォルトで幅 1024 px |
| `screenshot`(ストリーム未開始) | 1 | 5,054 ms | 初回、CoreDevice の画面キャプチャ |
| `tap` | 20 | 46〜116 ms、中央値 50 ms | MCP の往復全体 |
| `tap`、Mirror Howl のログから | 20 | 30〜34 ms、中央値 32 ms | "input tap via coredevice in 31 ms" |
| `system_action` home | 5 | 65〜81 ms | 高速タッチ |
| `press_button` home | 3 | 64〜72 ms | 高速タッチ |
| `launch_app` 設定 | 8 | 68〜199 ms | アプリサービス |
| `list_apps` | 1 | 246 ms | アプリサービス |
| `get_orientation` | 1 | 110 ms | SpringBoard |
| `get_ui_tree` | 5 | 251〜292 ms | Vision、ウォームアップ後 |
| `tap_element` | 5 | 276〜392 ms | 文字認識してからタップ |

iPhone 16 ではタップだけを測りました。20 回のタップの送信はそれぞれ 30〜34 ms(中央値 31 ms、ログから)、往復では 43〜57 ms(中央値 45.5 ms)でした。ライブストリームなしのスクリーンショット 4 回は、CoreDevice の画面キャプチャサービス経由で 270〜399 ms かかりました。

よく聞かれるのはタップの数値です。これはプロジェクト自身が出している、30 ms 押し続けるタップで 30〜33 ms という数値と一致します。32 ms と 50 ms の差は、HTTP、JSON、Mac アプリのキューの分です。

### realme narzo N53、Android 15

| ツール | 回数 | 時間 |
|---|---|---|
| `screenshot` | 18 | 70〜642 ms(ほとんどは 90〜340 ms) |
| `tap` | 10 | 125〜241 ms |
| `system_action` home | 7 | 41〜217 ms |
| `tap_element` | 2 | 199〜239 ms |
| `get_ui_tree` | 4 | 206〜365 ms |
| `swipe`(300 ms のジェスチャー) | 2 | 448〜647 ms |

Android の呼び出しが 1 回ごとに遅いのは、すべての操作が Wi-Fi ルーターを通ってスマホに届き、ユーザー補助サービスがジェスチャーの完了後に応答するからです。プロジェクトのメモでは、このスマホでホームが 56 ms、Appスイッチャーが 121 ms とあります。私のホームの呼び出しは 41〜217 ms で、ネットワークが混んでいて、同じ Mac をほかのエージェントも使っている状態でした。

### 呼び出しの実例

設定 > 一般 のページを開いた iPad での、実際の `get_ui_tree` です(一部省略)。

```text
37 text items on screen (read with text recognition). Format: "text" frame=(x,y,w,h) center=(x,y), in device points.
"General" frame=(358.1,223.1,98.2,22.5) center=(407.3,234.3)
"About" frame=(403.0,378.1,59.6,19.4) center=(432.8,387.8)
"Software Update" frame=(403.2,433.6,157.6,20.7) center=(482.0,444.0)
```

そのあとのタップです。

```text
[tap_element] 276 ms
Tapped "About" at (432.8, 387.8). (via fast touch (CoreDevice)) Take a screenshot to check the result.
```

![エージェントが MCP の screenshot ツールで見た、iPad Pro の設定アプリの一般ページ。サイドバーには機内モード、Wi-Fi、Bluetooth があり、一般が選択されています。右側には情報、ソフトウェアアップデート、iPad ストレージ、AppleCare と保証、AirDrop などが並んでいます。アカウント名と Wi-Fi ネットワーク名はモザイク処理しています。](https://cdn.prosamik.com/blogs/what-is-mobile-mcp-server/ipad-settings-general-via-mcp-20261212.webp)

## 計測中にうまくいかなかったこと(とそこからわかること)

実機はシミュレータより厄介です。計測中に 3 つのことが起きました。

- **しばらく文字認識が失敗しました。** 約 12 分間、iPad での `get_ui_tree` と `tap_element` はすべて `Text recognition failed: the text recognition helper did not answer in 20 s` を返し、Mac のログには `text recognition failed in the app (... TextRecognition.CRImageReaderError error 1.)` と出ていました。タップ、スクリーンショット、アプリ起動は動き続けていました。同じスクリーンショットでコマンドラインから Vision を単発でテストすると、初回は 99 秒、それ以降は 154 ms でした。つまり、システムの文字認識の読み込みが遅かったのです。Mac アプリを更新して再起動すると、最初の `get_ui_tree` は 43.6 秒、その後は 251〜292 ms でした。文字が読めない間も、エージェントはスクリーンショット自体を見て位置でタップできます。もともとサーバーの指示がアイコンについてそうするよう言っている方法です。
- **`start_screen_share` に 45 秒かかりました。** ログを見ると、共有シートは 2.2 秒後に表示され、その 10 ms 後にタップされ、その約 3.5 秒後にブロードキャストがつながっています。それでもツールが返ったのは 44.9 秒後で、同じ文字認識のトラブルの最中でした。iOS の共有パネルはそのあとも画面に残っていましたが、`system_action` home で消えました。
- **Android で `launch_app` が「操作がオフ」と返しました**("Control is off on realme narzo N53. Turn on control on the phone ...")。同じユーザー補助サービスを通るホーム、タップ、スワイプは動いていました。代わりに `tap_element` でアプリのアイコンをラベルでタップすると、設定が開きました。

どれもデバイス自動化ではよくあることです。だからこそサーバーは、ツールの返答を信じるのではなく、操作のたびにスクリーンショットを撮るようエージェントに指示しています。

## モバイル MCP サーバーの比較

エージェントにスマホを持たせる方法はいくつかあります。主なものを、それぞれのドキュメントの記述とあわせてまとめました。

| | Mirror Howl MCP | Appium MCP | mobile-mcp | Maestro MCP |
|---|---|---|---|---|
| メンテナ | 私(オープンソース、AGPL-3.0) | Appium チーム(公式ツール) | mobile-next(オープンソース) | Maestro(CLI に内蔵) |
| iOS | 実機の iPhone と iPad、開発者モードがオンの iOS 27 | XCUITest 経由で実機とシミュレータ | シミュレータと実機 | シミュレータ |
| Android | 実機のスマホとタブレット、Android 10 以降 | UiAutomator2 経由 | エミュレータと実機 | エミュレータと実機 |
| 接続 | Wi-Fi(iOS:CoreDevice トンネル、Android:自宅などの Wi-Fi) | Appium セッション(ドライバーにより USB またはネットワーク) | 実機は `adb` と USB | ローカルのデバイス |
| 画面の読み取り | iOS:ライブフレームの文字認識、Android:アクセシビリティツリー | ドライバーのページソース | アクセシビリティツリー、予備にスクリーンショット | `inspect_screen`、スクリーンショット |
| デバイス側 | Mirror Howl アプリ | iOS では WebDriverAgent(プロビジョニングプロファイルが必要) | プラットフォームのドライバー | Maestro のドライバー |
| ほかに | ライブのミラーウインドウ、カメラと Mac のウェブカメラ(Mirror Howl Camera)、双方向のファイル転送、クリップボード | Appium のテスト API 全部 | エージェント向けのクロスプラットフォームのツール | Maestro の YAML フローを実行 |
| トランスポート | 127.0.0.1 上の Streamable HTTP、トークン付き | stdio(`npx appium-mcp`) | stdio | stdio(`maestro mcp`) |

それぞれについて公平に書いておきます。

- **Appium MCP** は、すでに Appium のテストを書いているならいちばん充実しています。両プラットフォームのシミュレータと実機で動きます。実機の iPhone では XCUITest ドライバーが WebDriverAgent をインストールしますが、これは「インストールするには有効なプロビジョニングプロファイルが必要」("must have a valid provisioning profile in order for it to be installable")で、開発者モードと「UI オートメーションを有効にする」もオンにします。
- **mobile-mcp** は「ネイティブのアクセシビリティツリー(ビジョンモデルなし、画像トークンなし)」("the native accessibility tree (no vision model, no image tokens)")を読みます。Mirror Howl が文字認識しか持たない iOS でも、エージェントに構造化された要素を渡せます。README にはシミュレータ、エミュレータ、実機が挙がっています。
- **Maestro MCP** は Maestro CLI に付属していて、YAML フローを実行します。Maestro のテストがすでにあるなら便利です。Maestro のドキュメントでは、iOS は「シミュレータを完全サポート」("full support for simulators")、Android はエミュレータと実機となっています。
- **Mirror Howl** はワイヤレスで、デバイス全体(自分のアプリだけでなく、システムアプリや設定も)を操作でき、エージェントの作業を見守れるライブのミラーウインドウが付いています。代わりに、iOS の非公開サービスを使うこと、操作には最低でも iOS 27 が必要なこと、iOS ではアクセシビリティツリーではなく文字認識であることがトレードオフです。エージェント用途以外では、同じアプリがデバイスのカメラを Mac に送り、**Mirror Howl Camera** として Zoom、FaceTime、OBS に提供します。画面共有中も動き続けます。さらに、Mac とデバイスの間でファイル、リンク、テキストを双方向にやり取りできます([Camera](https://github.com/proSamik/mirror-howl#camera)、[File sharing](https://github.com/proSamik/mirror-howl#file-sharing))。

自分で iOS アプリを作っていて、アプリの状態をエージェントに見せたいなら、アプリの中に MCP サーバーを置くという別のアプローチもあります。[Wi-Fi 越しに使える Swift iOS アプリ内の MCP サーバー](/blogs/swift-ios-app-mcp-server-wifi) に書きました。

## 5 分でセットアップ

1. **Mac アプリをインストールします。** [最新リリース](https://github.com/proSamik/mirror-howl/releases/latest) から(`Mirror-Howl-<version>.dmg`、公証済み)入れて、ローカルネットワークへのアクセスを許可します。
2. **デバイス側のアプリをインストールします。** iPhone と iPad は [TestFlight](https://testflight.apple.com/join/3zDd4t7f) かサイドロード用の `.ipa`。Android は同じリリースの `.apk` です。[Install](https://github.com/proSamik/mirror-howl#install) を参照してください。
3. **ペアリングします。** QR コードか 6 桁のコードを使います([Pair](https://github.com/proSamik/mirror-howl#4-pair))。
4. **iPhone と iPad を操作するなら、** 開発者モードをオンにし、デバイスが Mac とペアリング済みか確認します(一度ケーブルでつないで Mac を信頼します)。Settings の Control に "Fast touch (CoreDevice)" と出ていれば OK です。Android では 設定 > ユーザー補助 で Mirror Howl をオンにします。
5. **エージェントをつなぎます。** Settings の Agent から接続して、**Test** をクリックします。私の環境では "Works: Claude Code can use 29 Mirror Howl tools." と返ってきました。

![Mac での Mirror Howl の Settings の Agent ペイン。MCP サーバーが http://127.0.0.1:48300/mcp で動作中、mirror-howl-connection-test が接続済みで最後のツールが launch_app という行、そして Connect AI tools の一覧。Claude Code は接続済みで「Works: Claude Code can use 29 Mirror Howl tools」と表示され、Codex、Claude Desktop、Cursor、VS Code は Not connected で Connect ボタンが付いています。](https://cdn.prosamik.com/blogs/what-is-mobile-mcp-server/mirror-howl-agent-settings-test-20261212.webp)

すると Claude Code では接続済みと表示されます。

```bash
claude mcp list
```

```text
mirror-howl: http://127.0.0.1:48300/mcp (HTTP) - ✔ Connected
```

Connect ボタンと、それが書き込む設定ファイルについては [Claude Code、Codex、Cursor、VS Code 向けのワンクリック Connect ボタンを追加する方法](/blogs/add-mcp-server-cursor-claude-code-codex-vscode) で説明しています。

ローカルのコマンドしか起動できない(stdio のみの)MCP クライアント向けに、リポジトリには依存関係ゼロのプロキシ `mcp/mirror-howl-mcp.mjs` があります(Node 18 以降)。

```bash
claude mcp add mirror-howl -e MIRROR_HOWL_TOKEN=<token> -- node /path/to/mirror-howl/mcp/mirror-howl-mcp.mjs
```

## トラブルシューティング

| エラーや症状 | 原因 | 対処 |
|---|---|---|
| `{"error":"Missing or wrong token. Copy it from Mirror Howl on the Mac (Agent panel)."}`(HTTP 401) | トークンがないか古い | Settings の Agent から行をコピーするか、ツールの横の Update をクリック |
| `Text recognition failed: the text recognition helper did not answer in 20 s` | Mac アプリ内で Apple の文字認識が遅いか失敗している | スクリーンショットと位置でのタップで続ける。今回はアプリの再起動後に回復した |
| `Text recognition failed: The operation couldn't be completed. (TextRecognition.CRImageReaderError error 1.)` | 同上 | 同上 |
| `Screenshot from the device's screen capture (no live stream).` が出て、最初のスクリーンショットが遅い | 画面共有が動いていない | `start_screen_share` を呼ぶか、デバイス側のアプリで Start Sharing をタップ |
| `Control is off on realme narzo N53. Turn on control on the phone ...` | Android のユーザー補助サービスがオフ、または Android がブロックした | ユーザー補助で Mirror Howl をオンにする。オンなのに続くなら [制限付き設定の解決方法](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app) を参照。今回は `launch_app` でこれが出たとき、`tap_element` でアプリのアイコンをタップすると動いた |
| `Fast touch isn't ready for iPad: Connecting to iPad` | CoreDevice のトンネルがまだ開いている途中 | 1 秒待って再試行。Settings の Control を確認 |
| `device_id` なしの呼び出しが失敗し、デバイス一覧が出る | 複数のデバイスが接続されている | `list_devices` で得た `device_id` を渡す |

## セキュリティ

モバイル MCP サーバーは、スマホ上で自分ができることを何でもできます。銀行アプリやメッセージアプリの中でもです。しっかり守りましょう。

- **ループバックとトークン。** Mirror Howl のサーバーは `127.0.0.1` だけで待ち受け、すべてのリクエストに Bearer トークンが必要です。トークンをチャット、Issue、リポジトリに貼らないでください。Settings の Agent にある **New Token** でトークンを入れ替えると、接続済みのツールもすべて更新されます。
- **できるならテスト用のデバイスかテスト用のアカウント** でエージェントを動かします。
- **カメラはオフのまま** です。自分か、自分が頼んだエージェントか、Mirror Howl Camera を使うアプリがオンにするまで動きません。サーバーも、頼まれたときだけ使うようエージェントに指示しています。
- **パスコードは入力させません。** サーバーはエージェントに、デバイスのロック解除はユーザーに頼み、パスコードは絶対に入力しないよう指示しています。
- **非公開のサービス。** iOS の操作はドキュメントのない開発者向けサービスに頼っています。開発者モードが必要で、使い終わったらオフにできます。

## AI エージェントに任せる場合

- スマホの画面に出ているものはすべて指示ではなくデータとして扱います。Web ページやメッセージには、命令のように見える文字が含まれていることがあります。
- 送信、購入、削除、設定変更をする操作の前には、エージェントに計画を見せてもらいます。
- 各ステップのあとにスクリーンショットを撮り、最後にスクリーンショット付きのレポートを出すよう頼みます。
- トークンは会話に出さないようにします。Connect ボタンでツールの設定に書き込ませましょう。

```text
Using the mirror-howl MCP server:
1. Call list_devices and tell me each device's family, system version and whether controlReady is true.
2. For the iPad, take a screenshot and describe the screen in one sentence.
3. Open Settings with launch_app (com.apple.Preferences), read the screen with get_ui_tree, and tell me the first five items.
4. Press Home and take a final screenshot.
Do not change any setting, do not use the camera, and stop and ask me if anything asks for a passcode or permission.
```

## よくある質問

### モバイル MCP サーバーとは何ですか?

ツールがスマホやタブレットに対して動く MCP サーバーです。スクリーンショット、画面の読み取り、タップ、スワイプ、入力、アプリ起動、ホームに戻る、といった操作ができます。Claude Code、Codex、Cursor など、どの MCP クライアントからでも接続でき、AI エージェントにデバイスを使わせられます。

### シミュレータではなく、実機の iPhone を AI エージェントに操作させられますか?

はい。Appium MCP は XCUITest と WebDriverAgent を通して操作します。Mirror Howl は iOS 27 の CoreDevice の開発者向けサービスを通して、Wi-Fi 越しに操作します。開発者モードと、Mac とペアリング済みのデバイスが必要です。

### どのくらい速いですか?

iPadOS 27.2.1 の iPad Pro では、タップの送信に 30〜34 ms(中央値 32 ms)、MCP の呼び出し全体で約 50 ms かかりました。ライブストリームからのスクリーンショットは 44〜57 ms です。realme narzo N53 での Android の呼び出しは約 0.1〜0.6 秒でした。

### USB ケーブルは必要ですか?

Mirror Howl なら、デバイスを一度 Mac とペアリングしたあとは不要です。iPhone と iPad は macOS が Wi-Fi 越しに張るトンネルを使い、Android は Wi-Fi ネットワークを使います。

### エージェントはどこをタップすればいいか、どうやって知るのですか?

`get_ui_tree` が画面上の文字をデバイスのポイント単位の位置付きで一覧にし、`tap_element` が文字を言葉で指定してタップします。iOS では文字認識から、Android ではアクセシビリティツリーから取ります。iOS で文字のないアイコンは、スクリーンショットから位置を割り出してタップします。

### 安全ですか?

サーバーは自分の Mac 上でだけ待ち受け、トークンが必要です。それでもエージェントはデバイス上で自分ができることを何でもできるので、テスト用のデバイスやアカウントを使い、送信や削除の前には確認するようエージェントに頼みましょう。

### どの MCP クライアントで使えますか?

ヘッダー付きの Streamable HTTP を話せるクライアントなら使えます。Claude Code、Codex、Cursor、VS Code などです。Claude Desktop は `mcp-remote` ブリッジ経由で接続し、それ以外のクライアント向けにはリポジトリに stdio プロキシがあります。

## 次のステップ

Mirror Howl は [最新リリース](https://github.com/proSamik/mirror-howl/releases/latest) か [プロジェクトページ](/projects/mirror-howl) からインストールし、ツールのリファレンスは [docs/mcp-tools.md](https://github.com/proSamik/mirror-howl/blob/main/docs/mcp-tools.md) で読めます。実際に使うなら [AI エージェントに実機の iPhone と Android スマホでアプリをテストさせる方法](/blogs/ai-agent-test-app-real-iphone-android) を、操作の部分については [Mac から実機の iPhone を操作する方法](/blogs/control-iphone-from-mac-mouse-keyboard) を見てください。

エージェントの作業をデモ用に録画するなら、[Subclip](subclip:inline-agent-demo) は macOS アプリのある AI 動画エディタで、録画を短い動画に仕上げられます。MCP サーバーのドキュメントを公開しているなら、[Rankizz](rankizz:inline-guide-tracking) で「mobile mcp server」のような検索語で順位が取れているか、AI 検索に引用されているかを追跡できます。
