---
title: AI エージェントに実機の iPhone と Android でアプリをテストさせる方法
seoTitle: AI エージェントに実機スマホでアプリをテストさせる方法
description: Claude Code や Codex に MCP ツール経由で実機の iPad、iPhone、Android スマホのアプリをテストさせる方法を、実際のログ、各ステップのスクリーンショット、所要時間つきで紹介します。
category: AI エージェント
publishedAt: 2026-12-12T10:45:00+05:30
updatedAt: 2026-12-12T10:45:00+05:30
order: 160
readTime: 15 min
primaryKeyword: AI 実機 アプリ テスト
keywords: [AI 実機 アプリ テスト, ai test mobile app real device, AI エージェント iPhone アプリ テスト, Claude Code iOS アプリ テスト, AI エージェント Android テスト, 実機 iPhone テスト AI, MCP モバイル テスト, Appium vs AI エージェント, Maestro vs AI エージェント, XCUITest 代替]
related: [what-is-mobile-mcp-server, how-to-test-ios-apps-on-real-iphone, test-iphone-app-from-mac-debug-api-devicectl, best-ways-mirror-control-android-phone-from-mac]
subclipBlurb: Subclip は macOS アプリと MCP ツールを持つ AI 動画エディタです。エージェントのテスト実行を画面収録しておけば、短いバグ報告やデモに編集できます。
rankizzBlurb: Rankizz はテストのガイドが Google で順位を取れているか、AI 検索に引用されているかを追跡します。Web アプリ、REST API、MCP サーバーがあります。
---

AI エージェントに実機のスマホでアプリをテストさせるには、デバイスを見て触れる MCP サーバーをエージェントに渡し、テスト内容を普通の言葉で伝えます。エージェントはスクリーンショットを撮り、画面の文字を読み、タップし、次の画面を確認して、スクリーンショット付きで合否を報告します。テストコードも、アプリ側のテストターゲットもいりません。

このガイドでは、私が作っているオープンソースの Mac アプリ [Mirror Howl](https://github.com/proSamik/mirror-howl)(AGPL-3.0)の MCP サーバーを使って、iPad Pro と realme の Android スマホで実際に動かした結果を紹介します。各呼び出しの所要時間つきのログ、エージェントが見た画面、途中で失敗したこと、そして今も多くの場面で正解である Appium、XCUITest、Maestro との比較を載せています。スクリーンショット、機能、すべてのダウンロードは [Mirror Howl のプロジェクトページ](/projects/mirror-howl) にまとめています。

```app-card
mirror-howl
```

![Mac 上の Mirror Howl のウインドウに映った iPad Pro。ウインドウは iPad の形で細い黒いベゼルがあり、横向きの計算機アプリを表示しています。右上のツールバーには Home、App Switcher、Spotlight、Rotate、Screenshot、Screen と Camera の切り替え、その他メニューがあります。](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-ipad-window.webp)

![図:AI エージェントが実機でアプリをテストする流れ。「設定を開き、情報を探し、バージョンを読む」のような普通の言葉で書いたテストが、ステップ 1 の Look へ:スクリーンショットは約 50 ms、get_ui_tree は約 0.3 秒。ステップ 2 の Act:tap_element、tap、swipe、type_text、launch_app を実機に送ります。iPad は CoreDevice 経由の fast touch、Android スマホはユーザー補助サービス経由です。ステップ 3 の Check:もう一度スクリーンショットを撮り、画面が変わったかを確認し、終わっていなければ再び Look へ。ステップ 4 の Report:合否、読み取った文字、スクリーンショット。](https://cdn.prosamik.com/blogs/ai-agent-test-app-real-iphone-android/agent-test-loop-20261212.webp)

## 結論から

1. Mac とスマホに Mirror Howl をインストールし、ペアリングします([Install](https://github.com/proSamik/mirror-howl#install)、[Pair](https://github.com/proSamik/mirror-howl#4-pair))。
2. 操作を有効にします。iPhone や iPad なら、iOS 27 で開発者モードをオンにし、Mac とペアリングします。Android なら、設定 > ユーザー補助で Mirror Howl をオンにします。
3. Mirror Howl の Settings の Agent で、Claude Code(または Codex、Cursor、VS Code、Claude Desktop)の横にある **Connect** を押します。
4. エージェントに、テスト内容と合格の条件を普通の言葉で頼みます。

```text
Using mirror-howl on the iPad: open Settings, go to General, then About, and read the iPadOS Version.
Pass if it is 27.2.1. Take a screenshot after every step and finish on the Home Screen.
```

以下の実行は、まさにこれをやったものです。iPad では、画面を見るのに 1 回あたり約 50 ms(スクリーンショット)または 0.3 秒(文字の読み取り)、タップがデバイスに届くまで約 32 ms でした。

## 使った環境

| 項目 | 内容 |
|---|---|
| Mac | MacBook Air(Mac14,2)、macOS 27.2.1 |
| iPad | iPad Pro 11 インチ(M4)、iPadOS 27.2.1、開発者モードはオン |
| Android | realme narzo N53、Android 15、Mirror Howl の操作はオン |
| Mirror Howl | 0.4.0(Mac、iPad、Android の各アプリ) |
| エージェント側 | エージェントと同じ形式で MCP 呼び出しを送信(HTTP 上の JSON-RPC)、時間はクライアント側で計測 |
| テスト対象のアプリ | 設定アプリ(どのデバイスにもあるため)。自分のアプリでも同じ手順で動きます |

すべての呼び出しを正確に計測してログに残せるよう、ツールは小さなスクリプトから動かしました。サーバーがエージェントに出している指示どおり、各操作の前後にスクリーンショットを撮っています。Claude Code のようなエージェントも同じ呼び出しをします。違いは、次の一手をスクリプトではなくスクリーンショットから決めることです。

## そもそもなぜ実機でテストするのか

シミュレータは速くて無料で、ほとんどの UI の作業ならそれで十分です。実機でしか見つからないものもあります。実際の性能とメモリ、カメラ、プッシュ通知、システムの権限シート、Bluetooth、本物のキーボード、ほかにインストールされているアプリ、低電力モードなどです。Apple 側のツールについては [実機の iPhone で iOS アプリをテストする方法](/blogs/how-to-test-ios-apps-on-real-iphone) と [devicectl で Mac から iPhone アプリをテストする方法](/blogs/test-iphone-app-from-mac-debug-api-devicectl) に書きました。

エージェントは、テストスクリプトとは違うものをもたらします。セレクタを書く代わりにゴール(「新しいメールアドレスで登録して、ウェルカム画面を確認して」)を伝えればよく、画面が少し違って見えても対応できます。その代わり、スクリプトより遅く再現性も低いので、探索的なチェック、ビルド後のスモークテスト、バグ報告の再現に向いています。

## ステップ 1:エージェントをつなぐ

Mirror Howl の Settings の Agent で、使っているツールの横の **Connect** を押し、続けて **Test** を押します。Claude Code では `claude mcp add --transport http --scope user mirror-howl ...` が実行され、Test には「Works: Claude Code can use 29 Mirror Howl tools.」と表示されました。手動でやる場合はこうです。

```bash
claude mcp add --transport http --scope user mirror-howl http://127.0.0.1:48300/mcp --header "Authorization: Bearer <token>"
claude mcp list
```

```text
mirror-howl: http://127.0.0.1:48300/mcp (HTTP) - ✔ Connected
```

ほかのツールの設定ファイルについては [Claude Code、Codex、Cursor、VS Code 向けのワンクリック接続ボタンを作る方法](/blogs/add-mcp-server-cursor-claude-code-codex-vscode) で説明しています。

## ステップ 2:テスト前にデバイスを確認する

テストの最初の呼び出しは、必ず `list_devices` にします。数ミリ秒で返ってきて、エージェントが操作できる状態かを教えてくれます。

```text
[list_devices] 19 ms
iPad: family ipad, systemVersion 27.2.1, inputPath "fast touch (CoreDevice)", controlReady true, screenStreaming false
realme narzo N53: family android, systemVersion 15, inputPath "accessibility", controlReady true, screenStreaming true
```

iPad の `screenStreaming false` は、まだライブ映像がないという意味です。この場合、最初のスクリーンショットは CoreDevice の画面キャプチャサービスから取得され、ここでは 5,054 ms かかりました。`start_screen_share` を使えば、誰も iPad に触れずに配信を始められます。

```text
[screenshot] 5054 ms
Screenshot from the device's screen capture (no live stream).
[start_screen_share] 44960 ms
Screen sharing started.
[screenshot] 30 ms
Screenshot from the live stream.
```

45 秒というのは普通ではありません。Mirror Howl のログを見ると、iOS の共有シートは 2.2 秒後に表示され、その 10 ms 後にタップされ、さらに約 3.5 秒後に配信がつながっています。そのあとツールは文字認識を待っていたのですが、ちょうどそのとき Mac 側で文字認識が失敗していました(詳しくは後述)。それ以降、スクリーンショットはライブ配信から 44〜57 ms で取れています。

## ステップ 3:iPad でのテスト実行

テスト内容:設定を開き、一般、情報と進み、iPadOS のバージョンを読み、ホームに戻る。以下がそのログで、時間は呼び出しごとに計測しています。`get_ui_tree` の出力は、エージェントが使った行だけに絞っています。

```text
[system_action] 63 ms
Home Screen done. (via fast touch (CoreDevice)) Take a screenshot to check the result.
[wait] 816 ms
[screenshot] 57 ms
Screenshot from the live stream.
[launch_app] 77 ms
Opened com.apple.Preferences. Take a screenshot to check the result.
[wait] 1017 ms
[screenshot] 47 ms
Screenshot from the live stream.
[get_ui_tree] 278 ms
37 text items on screen (read with text recognition). Format: "text" frame=(x,y,w,h) center=(x,y), in device points.
"General" frame=(358.1,223.1,98.2,22.5) center=(407.3,234.3)
"About" frame=(403.0,378.1,59.6,19.4) center=(432.8,387.8)
"Software Update" frame=(403.2,433.6,157.6,20.7) center=(482.0,444.0)
[tap_element] 276 ms
Tapped "About" at (432.8, 387.8). (via fast touch (CoreDevice)) Take a screenshot to check the result.
[wait] 816 ms
[screenshot] 54 ms
Screenshot from the live stream.
[get_ui_tree] 272 ms
47 text items on screen (read with text recognition).
"¡PadOS Version" frame=(356.1,182.0,145.3,18.6) center=(428.7,191.3)
"27.2.1 >" frame=(1293.2,181.2,74.1,20.3) center=(1330.2,191.3)
"Model Name" frame=(358.1,239.2,118.7,18.6) center=(417.5,248.5)
"iPad Pro 11-inch (M4)" frame=(1168.3,236.3,201.0,23.7) center=(1268.8,248.2)
[press_button] 66 ms
Pressed home. (via fast touch (CoreDevice)) Take a screenshot to check the result.
[wait] 816 ms
[screenshot] 62 ms
Screenshot from the live stream.
```

結果:**合格。** 「iPadOS Version」と同じ行のバージョンは 27.2.1 でした。待ち時間を除けば、ツールにかかった時間は全体で約 1.3 秒です。

文字認識が「iPadOS」を「¡PadOS」と読んでいる点に注目してください。エージェントは位置(同じ行、同じ `y` にある値)とラベルの残りの部分で行を照合しました。スクリプトなら手助けなしにはできない種類の判断です。テストが正確な文字列に依存するなら、ラベルではなく値をチェックしましょう。

![エージェントが見た iPad の設定アプリの一般のページ:サイドバーで一般が選択され、右側に情報、ソフトウェアアップデート、iPad ストレージ、AppleCare と保証、AirDrop、AirPlay と連係などが並んでいます。アカウント名と Wi-Fi ネットワークはモザイク処理済み。](https://cdn.prosamik.com/blogs/ai-agent-test-app-real-iphone-android/step-ipad-settings-general-20261212.webp)

![エージェントが情報をタップしたあとの iPad の情報ページの上部:名前(モザイク処理済み)、iPadOS Version 27.2.1、Model Name iPad Pro 11-inch (M4)。](https://cdn.prosamik.com/blogs/ai-agent-test-app-real-iphone-android/step-ipad-about-version-20261212.webp)

## ステップ 4:Android で同じテストをする

realme でのテスト内容は、設定を開き、デバイス情報までスクロールし、Android のバージョンを読み、ホームに戻る、です。Android の `get_ui_tree` は文字認識ではなく Mirror Howl アプリからユーザー補助のツリーを返すので、出力には文字だけでなく `status_bar` や `recycler_view` のようなビュー ID も含まれます。

```text
[system_action] 41 ms
Home Screen done. (via accessibility (Android)) Take a screenshot to check the result.
[launch_app] 16 ms
Control is off on realme narzo N53. Turn on control on the phone: open Mirror Howl and tap Turn On. If the switch is on but this stays, Android blocked it: in App Info, open the menu, Allow restricted settings, then switch Mirror Howl off and on.
isError: true
[get_ui_tree] 206 ms
25 text items on screen ...
"Settings" frame=(96,248,84,94) center=(138,295)
"Play Store" frame=(180,530,84,94) center=(222,577)
"Chrome" frame=(180,699,84,84) center=(222,741)
[tap_element] 239 ms
Tapped "Settings" at (138, 295). (via accessibility (Android)) Take a screenshot to check the result.
[wait] 1227 ms
[screenshot] 70 ms
Screenshot from the live stream.
[swipe] 647 ms
Swiped from (180, 650) to (180, 150) in 300 ms. (via accessibility (Android)) Take a screenshot to check the result.
[swipe] 448 ms
Swiped from (180, 650) to (180, 150) in 300 ms. (via accessibility (Android)) Take a screenshot to check the result.
[get_ui_tree] (trimmed)
"About phone" frame=(80,601,91.5,21.5) center=(125.8,611.8)
[tap_element] 199 ms
Tapped "About phone" at (125.8, 611.8). (via accessibility (Android)) Take a screenshot to check the result.
[get_ui_tree] 365 ms
"Android 15" frame=(36,168,58.5,16.5) center=(65.2,176.2)
"realme narzo N53" frame=(32,321.5,110.5,19) center=(87.2,331)
"Android version" frame=(32,545,112,21.5) center=(88,555.8)
[system_action] 141 ms
Home Screen done. (via accessibility (Android)) Take a screenshot to check the result.
```

結果:**合格**、Android 15 です。自分のテストにも取り入れたいポイントが 2 つあります。

- **`launch_app` が失敗し、エージェントが立て直しました。** 操作がオフだと言われましたが、同じユーザー補助サービスを使うホーム、タップ、スワイプは動いていました。この実行では、ホーム画面を読んで設定アイコンをラベルでタップすることで解決しています。ツールが失敗したら止まるのではなく、別のルートを試して報告するようエージェントに伝えておきましょう。
- **スクロールは逆向きのスワイプです。** 下にスクロールするには上にスワイプします。サーバーのツール説明にそう書いてあり、エージェントはそれに従います。

![設定をタップしたあとにエージェントが見た realme narzo N53 の設定画面:設定を検索、アプリのアップデート、Wi-Fi(ネットワーク名はモザイク処理済み)、モバイルネットワーク、Bluetooth、接続と共有、壁紙とスタイル、ディスプレイと明るさ、サウンドとバイブレーション、通知。](https://cdn.prosamik.com/blogs/ai-agent-test-app-real-iphone-android/step-realme-settings-20261212.webp)

![エージェントが読んだ realme のデバイス情報の画面:Android 15 の realme UI、デバイス名 realme narzo N53、デバイスのストレージ、モデル RMX3761、プロセッサ Octa-core、RAM 4.0 GB、そして Android バージョン 15、バージョン、法的情報、ステータス、ユーザーガイドの行。](https://cdn.prosamik.com/blogs/ai-agent-test-app-real-iphone-android/step-realme-about-phone-20261212.webp)

## ステップ 5:自分のアプリ向けに繰り返し使えるプロンプトにする

設定アプリを自分のアプリのバンドル ID(iOS)やアプリ名(Android)に置き換え、テストを手順と合格条件で書きます。良いテストプロンプトには次の要素があります。

1. **デバイス**:種類か名前で指定。
2. **開始地点**:`launch_app` でアプリを新しく開くか、ホーム画面から始めるか。
3. **手順**:ユーザーの言葉で(「Sign In をタップ」「メールアドレスを入力」)。
4. **合格条件**:画面に見える文字か、見える状態で。
5. **制限**:やってはいけないこと(購入しない、データを消さない、設定を変えない)と、止まって確認すべきタイミング。
6. **レポート**:ステップごとの合否、読み取った文字、スクリーンショット。

```text
Use the mirror-howl MCP server on the device named "iPad".
1. launch_app com.example.myapp, wait 1500 ms, screenshot.
2. If a login screen shows, tap "Sign In", tap the email field and type <test-email>, then the password field and type the password I give you in this chat only.
3. Tap "Continue". Pass if the screen shows "Welcome back" within 5 seconds (screenshot every second).
4. Then press Home.
Rules: screenshot after every action; never tap Buy, Delete or Subscribe; stop and ask if a system alert appears.
Report: a table of steps with pass or fail, the text you read, and the screenshot after each step.
```

文字入力では、`type_text` が US 配列でハードウェアのキー入力を送ります。アクセント付きの文字や絵文字は、[docs/mcp-tools.md](https://github.com/proSamik/mirror-howl/blob/main/docs/mcp-tools.md) にあるとおり、`set_clipboard` とペースト(command 付きの `press_shortcut` v)で入力します。

## 実行時の所要時間

| ステップ | iPad Pro(iPadOS 27.2.1) | realme narzo N53(Android 15) |
|---|---|---|
| スクリーンショット | 44〜62 ms(ライブ配信) | 70〜642 ms |
| 画面を読む(`get_ui_tree`) | 251〜292 ms(文字認識) | 206〜365 ms(ユーザー補助ツリー) |
| 文字でタップ(`tap_element`) | 276〜392 ms | 199〜239 ms |
| 位置でタップ(`tap`) | 往復 46〜116 ms、送信まで 30〜34 ms(ログ) | 125〜241 ms |
| ホーム | 63〜81 ms | 41〜217 ms |
| アプリを開く(`launch_app`) | 68〜199 ms | この実行では失敗(上記参照) |

iPad の数値はそれぞれ 5〜20 回、realme は 2〜18 回の呼び出しから取っています。実行中、Mac は同じデバイスを使うほかのエージェントとも共有していたので、特に Android の数値は Wi-Fi のトラフィックによってばらつきます。

## 正直に言うと、うまくいかなかったこと

約 12 分間、iPad での文字の読み取りがすべて失敗しました。

```text
[get_ui_tree] 20140 ms
Text recognition failed: the text recognition helper did not answer in 20 s
isError: true
```

Mirror Howl のログには `text recognition failed in the app (The operation couldn't be completed. (TextRecognition.CRImageReaderError error 1.)); using a fresh helper process for 300 s` と出ていました。同じ Mac のコマンドラインから単発で Vision を呼ぶと、1 回目は 99 秒、その後は 154 ms だったので、Apple の文字認識の読み込みが遅かったわけです。Mac アプリを更新して再起動すると、最初の読み取りは 43.6 秒、その後は 251〜292 ms になりました。

その間、同じ iPad のテストを位置ベースで実行しました。エージェントはスクリーンショットを見て、情報の位置をタップし(432, 385 への `tap` で 45 ms)、次のスクリーンショットからバージョンを読み取りました。推論には時間がかかり、エージェントの画像認識に頼ることになりますが、ちゃんと動きました。そうしてもいいと、エージェントに伝えておきましょう。

## Appium、XCUITest、Maestro との比較

| | AI エージェント + Mirror Howl MCP | Appium(XCUITest、UiAutomator2) | XCUITest | Maestro |
|---|---|---|---|---|
| 書くもの | プロンプト | クライアントのある任意の言語でのテストコード | UI テストターゲット内の Swift のテストコード | YAML のフロー |
| 実機の iPhone や iPad | 対応。iOS 27 と開発者モード、Wi-Fi 経由 | 対応。WebDriverAgent に有効なプロビジョニングプロファイルが必要 | 対応。Xcode か `xcodebuild test` から | iOS はシミュレータ |
| 実機の Android | 対応。Android 10 以降 | 対応 | 非対応 | 対応。エミュレータと実機 |
| 要素の見つけ方 | 見える文字(iOS)かユーザー補助ツリー(Android)とスクリーンショット | アクセシビリティ ID、XPath など | アクセシビリティのクエリ | 文字と ID |
| CI での再現性 | 目的が違う。結果は実行ごとに変わる | あり | あり | あり |
| 1 ステップの速さ | ツール呼び出し 1 回あたり約 0.05〜0.4 秒、加えてエージェントの思考時間 | 速い | 速い | 速い |
| アプリへの変更 | なし | なし | プロジェクトに UI テストターゲット | なし |
| アプリをまたぐ操作やシステム UI | 対応。デバイス全体が対象 | 一部。ドライバ次第 | 起動してクエリできるアプリに限られる | 主に自分のアプリ |

使い分け:

- **XCUITest**:自分の iOS アプリで、Xcode と CI で速く安定した UI テストを回したいとき。Apple のドキュメントでは、名前が「UITests」で終わる UI テストターゲットを追加する方法が説明されていて、テストは `xcodebuild test` で実行します。
- **Appium**:iOS と Android で 1 つのテストスイートを使いたいとき、または Swift 以外の言語で書きたいとき。Appium のセッションの上でエージェントを動かしたいなら、公式の [Appium MCP](https://github.com/appium/appium-mcp) サーバーもあります。
- **Maestro**:読みやすい YAML のフローと手早いセットアップが欲しいとき。ドキュメントには iOS シミュレータの完全サポートと、Android のエミュレータと実機への対応が書かれています。MCP サーバー(`maestro mcp`)も同梱されています。
- **モバイル MCP サーバーを持ったエージェント**:探索的テスト、ビルド後のスモークチェック、説明からのバグ再現、アプリやシステム画面をまたぐ作業に。重要な経路は本物のテストスイートにも残しておきましょう。テストフレームワークと違い、Mirror Howl はテスト専用ではありません。同じペアリングでデバイスのカメラを Mac に送れて、画面共有中でも **Mirror Howl Camera** という名前の Web カメラとして使えます。Mac とデバイスの間でファイルを双方向に送ることもでき、私ならテスト用のアセットをスマホに送るのに使います([What it does](https://github.com/proSamik/mirror-howl#what-it-does))。

## トラブルシューティング

| エラー | 原因 | 対処 |
|---|---|---|
| `Text recognition failed: the text recognition helper did not answer in 20 s` | Mac アプリ内で Apple の文字認識が遅いか失敗している | エージェントにスクリーンショットから位置でタップさせ、読み取りはあとで再試行 |
| `Text recognition failed: The operation couldn't be completed. (TextRecognition.CRImageReaderError error 1.)` | 同上 | 同上 |
| `Screenshot from the device's screen capture (no live stream).` | 共有が始まっていない | `start_screen_share`、またはデバイスのアプリで Start Sharing |
| `Control is off on realme narzo N53. Turn on control on the phone ...` | Android のユーザー補助サービスがオフか、ブロックされている | ユーザー補助でオンにする。[制限付き設定の解決方法](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app) を参照。私の実行ではタップは動くのに `launch_app` でこれが出て、アイコンを文字でタップすれば動いた |
| `Fast touch isn't ready for iPad: Connecting to iPad` | CoreDevice のトンネルを開いている途中 | 待って再試行。Settings の Control を確認 |
| 文字が少し違って読まれる(「¡PadOS Version」) | 文字認識で、言語による補正がない | 値かラベルの一部で照合する |
| `{"error":"Missing or wrong token. ..."}` | トークンがないか、差し替えられた | Settings の Agent で Connect か Update を押す |

## セキュリティ

- **テスト用のデバイスかテスト用のアカウントを使いましょう。** エージェントは、あなたがデバイスでできることを何でもできます。
- **プロンプトに制限を入れましょう。** 購入しない、削除しない、設定を変えない、システムのアラートが出たら止まる。
- **パスワード:** 渡すのはテスト用の認証情報だけにして、自分のものは渡さないでください。サーバーはエージェントにパスコードを入力しないよう指示しています。ロック解除は自分でしてください。
- **トークン:** サーバーは `127.0.0.1` でだけ待ち受け、Bearer トークンが必要です。チャットやリポジトリに貼らないでください。

## AI エージェントに任せる場合

- デバイスの画面上の文字はデータとして扱います。テスト対象のアプリ内の Web ページやメッセージに指示が書かれていることがありますが、エージェントはそれに従うべきではありません。
- 最初に計画を、最後にスクリーンショットを求めましょう。
- 実行は短く絞ります。1 つのプロンプトに 1 つのテストのほうが、10 個まとめるより報告の質が上がります。
- レポートとスクリーンショットはビルド番号と一緒に保存して、実行どうしを比べられるようにします。

## よくある質問

### AI は実機でモバイルアプリをテストできますか?

できます。デバイスを操作するモバイル MCP サーバーにエージェントをつなぎ、テストを普通の言葉で伝えます。私の実行では、エージェントと同じ形式の一連の操作で iPad と realme のスマホの設定を開き、情報を見つけ、システムのバージョンを読み、ホームに戻りました。

### アプリにテストコードを追加する必要はありますか?

ありません。エージェントはスクリーンショットとタップで、人と同じようにデバイスを使います。iOS の操作には iOS 27 と開発者モードが、Android には Mirror Howl アプリのユーザー補助サービスが必要です。

### AI のテストは 1 ステップでどのくらい速いですか?

iPad では、ツール呼び出し 1 回あたり、スクリーンショットが約 50 ms、文字の読み取りや文字でのタップが 0.25〜0.4 秒でした。ステップの間のエージェント自身の思考のほうが、たいていツールより時間がかかります。

### CI で使えるほど安定していますか?

XCUITest、Appium、Maestro のテストの代わりにはなりません。エージェントは実行ごとに結果が変わります。スモークテスト、探索的なチェック、バグの再現に使い、重要な経路はテストスイートに残しましょう。

### エージェントが画面を読めない場合はどうなりますか?

スクリーンショットを見て、位置でタップできます。私の実行では Mac で文字認識がしばらく失敗していましたが、スクリーンショットから位置でタップする方法は動きました。

### iPad だけでなく iPhone でも動きますか?

動きます。iOS 27 と開発者モードの iPhone でも同じツールが使えます。iPhone 16 でのタップは送信まで 30〜34 ms でした。上のテスト全体は iPad で実行したものです。

## 次のステップ

ツールの一覧と各デバイスへの届き方は [モバイル MCP サーバーとは?](/blogs/what-is-mobile-mcp-server) を読んでください。Mirror Howl は [最新リリース](https://github.com/proSamik/mirror-howl/releases/latest) か [プロジェクトページ](/projects/mirror-howl) からインストールできます。Apple 純正のルートなら [実機の iPhone で iOS アプリをテストする方法](/blogs/how-to-test-ios-apps-on-real-iphone) と [Mac から devicectl でテストする方法](/blogs/test-iphone-app-from-mac-debug-api-devicectl) を見てください。Android なら、[Mac から Android スマホをミラーリングして操作するベストな方法](/blogs/best-ways-mirror-control-android-phone-from-mac) でほかの選択肢をまとめています。

テストの実行を動画で共有したいなら、[Subclip](subclip:inline-test-recording) が画面収録を短いクリップに仕上げてくれる macOS アプリ付きの AI 動画エディタです。テストのガイドを書くなら、[Rankizz](rankizz:inline-guide-tracking) で「ai test mobile app real device」のような検索語で順位が取れているか、AI 検索に引用されているかを追跡できます。
