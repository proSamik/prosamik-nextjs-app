---
title: idb とは?Meta の iOS 自動化ツールを実機の iPhone で試した
seoTitle: idb とは?Facebook の iOS 自動化ツールを実際に試した
description: idb(iOS Development Bridge)は、iOS シミュレータとデバイスを自動化する Meta のオープンソース CLI です。何ができるのか、実機の iPhone と iPad で何が起きたのかを紹介します。
category: 開発ツール
publishedAt: 2026-12-12T13:30:00+05:30
updatedAt: 2026-12-12T13:30:00+05:30
order: 176
readTime: 16 min
primaryKeyword: idb iOS
keywords: [idb iOS, facebook idb, fb-idb, idb_companion, iOS Development Bridge, idb 実機, idb ui tap, idb devicectl 比較, idb Appium 比較, idb Wi-Fi iPhone, idb Homebrew インストール, Meta idb]
related: [what-is-mobile-mcp-server, ai-agent-test-app-real-iphone-android, control-iphone-from-mac-mouse-keyboard, test-iphone-app-from-mac-debug-api-devicectl]
subclipBlurb: Subclip は macOS アプリのある AI 動画エディタです。idb video やデバイスのミラーで録った mp4 を、短いテストレポートやデモに編集できます。
rankizzBlurb: Rankizz は iOS ツールのガイドが Google で順位を取れているか、AI 検索に引用されているかを追跡します。Web アプリ、REST API、MCP サーバーがあります。
---

idb は iOS Development Bridge の略で、Mac から iOS シミュレータとデバイスを自動化するための、Meta(Facebook)製のオープンソースのコマンドラインツールです。2 つの部分に分かれています。Mac 上で動いて Apple の非公開フレームワークとやり取りする Swift 製の gRPC サーバー `idb_companion` と、同じ Mac でも別のマシンでも動く Python クライアント `idb`(`pip install fb-idb`)です。アプリのインストールと起動、スクリーンショット、動画の録画、ログのストリーミング、ファイルの送受信、アクセシビリティツリーの読み取り、タップやスワイプや文字入力の送信を、ほぼひとつのそろったコマンド群で行えます。

Xcode 27.2 の Mac にインストールし、iOS 27.2.1 の iPhone 16 と iPadOS 27.2.1 の iPad Pro に向けてみました。どちらもペアリング済みで、開発者モードはオンです。かいつまんで言うと、idb はしっかり生きていて(2 週間前にリリース、昨日もコミットあり)、iOS 27.2 のシミュレータでは試したことがすべて動きました。一方、実機は Wi-Fi だけで Mac につながっていて、idb からはまったく見えませんでした。`idb list-targets` の結果は `No available targets` です。以下では、すべてのやり取りとその理由、そして idb を Apple の `devicectl`、XCUITest、Appium、さらに [Mirror Howl](https://github.com/proSamik/mirror-howl)([プロジェクトページ](/projects/mirror-howl))と比べます。Mirror Howl は、実機の iPhone、iPad、Android スマホを Wi-Fi 越しに操作する、私が作ったオープンソース(AGPL-3.0)の Mac アプリです。どれがどんな場面で向いているか、idb が私のアプリより優れている点も含めて、はっきり書きます。

```app-card
mirror-howl
```

![iPad の形をした Mirror Howl のウインドウで、Mac にミラーリングされた iPad Pro。細い黒いベゼルの中に横向きの計算機アプリが映り、右上のツールバーにはホーム、Appスイッチャー、Spotlight、回転、スクリーンショット、画面とカメラの切り替え、その他のメニューが並んでいます。](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-ipad-window.webp)

## 結論から

- **何か:** iOS シミュレータとデバイスを自動化するための CLI と Python クライアント(`fb-idb`)、そして Mac 側のサーバー(`idb_companion`)です。MIT ライセンスで、Facebook で作られ、今は GitHub の `meta` organization にあります。
- **インストール:** `brew tap meta/fb`、`brew trust meta/fb`、`brew install meta/fb/idb`(README の現在の手順)、または Homebrew の `idb-companion` と `pip install fb-idb` です。
- **シミュレータ:** 得意分野です。スクリーンショット、動画、ログ、アクセシビリティツリー、ラベルでのタップ、座標でのタップ、文字入力が、iOS 27.2 のシミュレータですべて動きました。1 コマンドあたり約 0.25〜0.4 秒です。
- **実機:** Mac が MobileDevice(usbmux)で認識しているデバイスに対応していて、最新のリリースでは CoreDevice 経由のタッチが加わりました。idb 自身のドキュメントによると、アクセシビリティの読み取りはシミュレータ専用です。Wi-Fi だけでつないだ私の iPhone と iPad は、まったく表示されませんでした。
- **メンテされている?** はい。v1.8.0 が 2026 年 11 月 30 日に出ていて、リポジトリには 2026 年 12 月 11 日のコミットがありました。
- **向いているのは:** シミュレータで大量にテストを回すとき、スクリプトから使える gRPC API がほしいとき、ログ、ファイル、動画をひとつのツールで扱いたいときです。ケーブルなしの Wi-Fi のスマホについては、私のデバイスに届いたのは devicectl と Mirror Howl で、idb は届きませんでした。

## テスト環境

| 項目 | 値 |
|---|---|
| Mac | MacBook Air、macOS 27.2.1、Xcode 27.2 |
| iPhone | iPhone 16、iOS 27.2.1、開発者モードはオン、ペアリング済み、Wi-Fi のみで接続 |
| iPad | iPad Pro 11 インチ (M4)、iPadOS 27.2.1、開発者モードはオン、ペアリング済み、Wi-Fi のみで接続 |
| シミュレータ | iOS 27.2 の iPhone 17 シミュレータを新規作成。テスト用に作り、終わったら削除 |
| idb (Homebrew) | `facebook/fb` tap の `idb-companion` 1.7.8、クライアントは venv に入れた PyPI の `fb-idb` 1.7.7 |
| idb (最新) | GitHub リリースの `idb_companion` と `fb-idb` 1.8.0、作業用フォルダから実行 |
| プレースホルダー | デバイスとシミュレータの ID は `<udid>` |

数値について 2 点補足します。以下の時間はすべて `idb` コマンド 1 回の開始から終了までなので、Python の起動も含みます。これは 1 回ごとに数百ミリ秒かかる固定のコストで、クライアントライブラリを使う常駐の Python スクリプトならもっと速くなります。また、シミュレータのテストの最初の数分間は、Mac がほかの作業でかなり忙しく(ロードアベレージが 500 超)、最初の呼び出しのいくつかが長くかかったことと、2 回のタイムアウトはそのせいです。該当箇所には印を付けています。

## idb の仕組み

idb は仕事を 2 つに分けていて、その分け方こそが設計の要です。

![図:idb の仕組みと、Xcode 27.2 上の idb 1.7.8 と 1.8.0 で今回のテストで届いた範囲。Python で書かれ pip install fb-idb で入れる idb CLI は、macOS、Linux などで動き、TCP または Unix ソケット越しの gRPC で idb_companion と話します。idb_companion は Mac 上の Swift 製 gRPC サーバーで、ターゲットごとに 1 つ動き、meta/fb または facebook/fb の Homebrew tap から入れます。companion は CoreSimulator 経由で iOS シミュレータを動かし、今回は list-apps、launch、screenshot、アクセシビリティツリー、ラベルでのタップ、文字入力、video、log がすべて動きました。実機の iPhone と iPad には MobileDevice と usbmux 経由で届き、そこでデバイスを待ち受けます。Wi-Fi のみの私のデバイスでは、usbmuxd のデバイスは 0 台で、idb list-targets は No available targets と返しました。別経路として、Apple の devicectl と Mirror Howl は Wi-Fi 越しの CoreDevice トンネルで同じデバイスに届き、そこでは開発者モードがオンの iPhone 16 と iPad Pro がつながっていました。idb 1.8.0 は CoreDevice HID 経由のデバイスへのタップを追加しましたが、デバイス一覧に見えているデバイスにしか使えません。idb のドキュメントによると、アクセシビリティの読み取りはシミュレータ専用で、HID 入力はデバイスでは一部だけ動きます。](https://cdn.prosamik.com/blogs/what-is-idb-ios-automation-real-iphone/idb-architecture-20261212.webp)

図の元データは本物の Excalidraw ファイルです:[idb-architecture.excalidraw](https://cdn.prosamik.com/blogs/what-is-idb-ios-automation-real-iphone/idb-architecture-20261212.excalidraw)。excalidraw.com で開けば編集できます。

### companion:Mac 上の Swift 製 gRPC サーバー

`idb_companion` は、シミュレータやデバイスと同じ macOS 上で動きます。idb のアーキテクチャのドキュメントでは、Swift で書かれた(grpc-swift と SwiftNIO 上の)gRPC サーバーで、1 プロセスにつき *1 つ* のターゲットを担当すると説明されています。同じリポジトリにある 2 つのフレームワーク `FBSimulatorControl` と `FBDeviceControl` をリンクしていて、これらが Apple の非公開フレームワークを包んでいます。シミュレータには CoreSimulator、デバイスには MobileDevice です。こうして idb は、Xcode にはできてもコマンドラインからは使えない機能を公開しています。README はこれを "exposing missing functionality"(足りない機能を公開する)と呼んでいます。

破壊的な操作(シミュレータの作成、消去、削除、デバイスのリカバリーモード)は companion 自体のフラグになっていて、あえて gRPC API には含めていません。リモートのクライアントがシミュレータを消せないようにするためです。

### クライアント:Python で、どこからでも

`idb` CLI は gRPC クライアントを包んだ薄い Python のラッパーです。Mac 上では companion の起動と停止を自動でやってくれます。Linux などほかの OS からは、`idb connect <host> <port>` か `IDB_COMPANION=host:port` で companion を指定します。これが README にある「デバイスラボ」の考え方です。1 台の Mac がシミュレータとデバイスを抱え、どこにあるテストランナーからでもそれを動かせます。クライアントライブラリを自分の Python コードに import することもできます。

### シミュレータとデバイスは別世界

idb のドキュメントはこの点を率直に書いています。シミュレータは macOS のプロセスの集まりなので、idb は多くのことを直接できます。シミュレータの中からアクセシビリティツリーを読む、HID イベントを注入する、画面を録画する、などです。実機では、Apple 自身のホストとデバイス間のサービスが許すことしかできず、それには `lockdown` 経由で届きます。そのため、同じコマンドでもターゲットによってまったく違う実装になるか、実装されていないかです。ドキュメントにははっきりこうあります。"Accessibility operations are currently supported on iOS Simulators only. HID operations work on Simulators, and a subset works on Devices."(アクセシビリティの操作は現在 iOS シミュレータのみ対応。HID の操作はシミュレータで動き、デバイスでは一部が動く)

### 2026 年後半の変化

リポジトリを読んで目についた変化が 3 つあります。

- **ほぼすべて Swift になりました。** アーキテクチャのページによると、companion とフレームワークは Objective-C++ から Swift に移され、Apple の非公開 API の例外を捕まえるための小さな Objective-C ライブラリだけが残っています。
- **CoreDevice 経由で実機をタッチできます。** 新しい `FBDeviceHID` ライブラリ(最初のコミットは 2026 年 11 月 18 日、v1.8.0 リリースで出荷)は、タップ、スワイプ、ピンチ、ホームと音量のボタン、USB キーボードのキーを、CoreDevice 経由で実機に送ります。CoreDevice は Xcode や `devicectl` が使うのと同じ系統の開発者向けサービスです。README には厳しい制限が書かれています。1 回のレシピは最大 256 イベント、長押しは 5 秒未満、テキストはデフォルトで US 配列、ロック、Siri、アクションボタンは不可です。
- **AI エージェント向けのガイド。** `idb help agent` はコーディングエージェント向けの指針を表示します。スクリーンショットより `idb ui describe-all --json` を優先する、座標ではなくアクセシビリティ ID やラベルでタップする、`--reason` で意図を記録する、`AI_AGENT` 環境変数で名乗る、といった内容です。idb に MCP サーバーはありませんが、シェルコマンドを実行するエージェントを明らかに意識して作られつつあります。

## idb は今もメンテされている?

はい、活発に。2026 年 12 月 12 日に GitHub で確認した内容です。

| 確認項目 | 結果 |
|---|---|
| リポジトリ | `github.com/meta/idb`(旧 `facebook/idb` の URL はリダイレクト)、MIT ライセンス、スター約 5,450、アーカイブされていない |
| 最新リリース | 2026 年 11 月 30 日の v1.8.0。v1.7.2〜v1.7.8 は 2026 年 10 月 14 日から 11 月 1 日の間に公開 |
| 最新のコミット | 2026 年 12 月 11 日(デバイスのキーボード配列と、全方向でのタッチ) |
| Homebrew tap | インストール時点では 1.7.8 のまま。formula には macOS 15 (Sequoia) と Xcode 26.0 以降が必要 |
| PyPI の `fb-idb` | PyPI の最新は 1.7.7。1.8.0 の wheel は GitHub リリースに添付 |

つまり、バージョンが少しずつずれています。Homebrew は 1.7.8、PyPI は 1.7.7、GitHub は 1.8.0 でした。私は Homebrew の組み合わせと 1.8.0 リリースの両方で試しました。

インストールについて一言。今の Homebrew は、信頼していない tap の formula を読み込みません。最初の `brew install idb-companion` はこう言って止まりました。

```text
Error: Refusing to load formula facebook/fb/idb-companion from untrusted tap facebook/fb.
Run `brew trust --formula facebook/fb/idb-companion` or `brew trust facebook/fb` to trust it.
```

その formula だけを信頼すれば十分で、インストールは 14 秒で終わりました。

```bash
brew tap facebook/fb
brew trust --formula facebook/fb/idb-companion
brew install idb-companion
python3 -m venv .venv && .venv/bin/pip install fb-idb
```

README の現在の手順は `brew tap meta/fb`、`brew trust meta/fb`、`brew install meta/fb/idb` で、companion とクライアントがまとめて入ります。

## 実テスト 1:iPhone と iPad(Wi-Fi のみ)

まず、macOS 自身に見えているもの。`devicectl` は両方のデバイスを、接続済み、ペアリング済み、開発者モード有効、トランスポートは `localNetwork`(ケーブルなし)と表示しました。

次に idb を、Homebrew の companion と PyPI のクライアントで。

```bash
idb list-targets
```

```text
No available targets
```

これに 6.8 秒かかりました。待ち時間と結果の理由は、companion 自身の一覧を見るとわかります(1.7.8 と 1.8.0 で同じ出力でした)。

```bash
idb_companion --list 1
```

```text
Providing targets across Simulator and Device sets.
Loaded All Private Frameworks [CoreSimulator]
MobileDevice: Loading from /System/Library/PrivateFrameworks/MobileDevice.framework
MobileDevice: Successfully loaded
No devices appeared within 5.0s of creating the device set
Reported 0 targets to stdout
```

1.8.0 の companion で iPhone を直接指定してみます。

```bash
idb_companion --udid <udid> --grpc-port 10882
```

```text
No target with UDID <udid> appeared within 5.0s in [FBSimulatorControl.SimulatorSet, DeviceSet: []]
```

1.8.0 のクライアントでも。

```bash
idb describe --udid <udid>
```

```text
Cannot spawn companion for <udid>, no matching target in available udids dict_keys([])
```

### idb に何も見えなかった理由

idb は、MobileDevice のデバイス通知を購読してデバイスを見つけます(`FBDeviceControl` の `AMDeviceManager` にある `AMDeviceNotificationSubscribe`)。その通知の元は `usbmuxd` で、iOS デバイスへの USB 接続とネットワーク同期の接続を仲介するデーモンです。短いスクリプトで `usbmuxd` にデバイス一覧を問い合わせると、**0 台** でした。私の iPhone と iPad には、ローカルネットワーク越しの CoreDevice トンネルからしか届かない状態でした。これは `devicectl` と Xcode が使う経路で、usbmux には現れません。

つまりこの構成では、idb のデバイス向けコマンドはどれも始まる前に止まります。どちらのバージョンでも、デバイスに対する `connect`、`describe`、`list-apps`、`screenshot`、`launch`、`ui tap`、`ui text`、`log`、`video` は使えません。1.8.0 の新しい CoreDevice のタッチ対応も、ここでは役に立ちません。companion はまずデバイスを自分のデバイスセットに入れる必要があるからです。

試せなかったこと:同じデバイスを USB ケーブルでつないだ場合です。今回は物理的にケーブルを挿せる状況になかったので、iOS 27.2.1 で USB 越しにどのデバイスコマンドが動くかは、自分のテストからは言えません。idb のドキュメントはデバイスを「接続された」("attached")ものとして説明していて、デバイスのコードは usbmux を通るので、試すならケーブルでつなぐ構成です。ここでは未検証として扱ってください。

デバイスの設定は何も変えていませんし、信頼や許可のダイアログも出ませんでした。idb がデバイスにまったく届かなかったからです。

## 実テスト 2:iOS 27.2 のシミュレータ

ターゲットに届くときに idb が何をするか見るため、iOS 27.2 の iPhone 17 シミュレータを作り、`simctl` でヘッドレスで起動して、idb 1.8.0 で動かしました。Homebrew の 1.7.8 の companion と 1.7.7 のクライアントでも、同じシミュレータの一覧表示とスクリーンショットは問題なくできました。

```bash
xcrun simctl create "idb-blog-test" com.apple.CoreSimulator.SimDeviceType.iPhone-17 com.apple.CoreSimulator.SimRuntime.iOS-27-2
xcrun simctl boot <udid>
idb list-targets
```

```text
idb-blog-test | <udid> | Booted | simulator | iOS 27.2 | None | No Companion Connected
```

`describe` は画面を 1206 x 2622 ピクセル、密度 3.0 で 402 x 874 ポイントと返し、`hid_text=True` を含め companion が対応している機能を一覧にしました。

### 実行ログ

| コマンド | 結果 | 時間 |
|---|---|---|
| `idb list-targets`(初回) | シミュレータ 1 台 | 12.0 秒(companion の起動、Mac が高負荷) |
| `idb describe --udid <udid>`(初回) | ターゲットの説明 | 7.7 秒 |
| `idb list-apps --udid <udid>` | システムアプリ、`com.apple.Preferences` も含む | 0.52〜0.70 秒(3 回) |
| `idb launch --udid <udid> com.apple.Preferences`(初回) | `{"pid": ...}` | 41.9 秒(初回起動、負荷 500 超) |
| `idb launch -f --udid <udid> com.apple.Preferences` | 設定を前面に出した | 0.34 秒 |
| `idb screenshot --udid <udid> out.png` | 1206 x 2622 の PNG | 252〜363 ms、中央値 258 ms(10 回) |
| `idb ui describe-all --udid <udid> --json` | アクセシビリティツリー全体 | 228〜335 ms、中央値 246 ms(5 回) |
| `idb ui describe --udid <udid> General --json` | ラベル、フレーム、ID `com.apple.settings.general` | 238 ms |
| `idb ui tap --udid <udid> About` | 一般 > 情報 を開いた(アクセシビリティの press) | 310 ms |
| `idb ui tap --udid <udid> 37 83` | 戻るボタン(HID タッチ) | 284 ms |
| `idb ui tap --udid <udid> 200 250` | 座標でのタップ | 315〜488 ms、中央値 386 ms(10 回) |
| `idb ui text --udid <udid> "keyboard"` | 設定の検索フィールドに入力 | 562 ms |
| `idb ui button --udid <udid> HOME` | ホーム画面 | 279 ms |
| `idb video --udid <udid> out.mp4` | H.264、1206 x 2622、10.0 秒のファイル | Ctrl-C まで実行 |
| `idb log --udid <udid>` | 6 秒で 4,864 行のログ | Ctrl-C までストリーム |

![idb screenshot で撮った、iPhone 17 シミュレータ上の iOS 27.2 の設定アプリ。大きな「設定」のタイトル、Apple アカウントのサインインカード、「検索と Siri を最適化中」、その下に一般、アクセシビリティ、アクションボタン、外観モード、カメラ、ホーム画面と App ライブラリ、検索と Siri が並び、下部に検索バーがあります。](https://cdn.prosamik.com/blogs/what-is-idb-ios-automation-real-iphone/idb-simulator-settings-20261212.webp)

いちばん良いのはアクセシビリティツリーです。操作可能な要素に絞ると、`describe-all` は `Settings`、`Search and Look Up`、`Show Related Content`、`Suggest Apps`、`Search Engine` のようなきれいなラベルを、ポイント単位のフレーム付きで返しました。エージェントやテストは座標を推測せずに名前でタップできます。`idb help agent` のガイドが勧めているのもこのやり方です。

文字入力は HID 経由で動きました。検索バーを位置でタップし、`idb ui text "keyboard"` を実行すると、フィールドにその単語が入りました。

![idb ui text で keyboard という単語を入力したあとの、iPhone 17 シミュレータ上の iOS 27.2 の設定の検索。下部の検索フィールドに keyboard と入ってカーソルがその後ろにあり、結果の欄には「"keyboard" の結果はありません」と表示され、ソフトウェアキーボードのパネルには文字の上で指をすべらせる入力のヒントが出ています。](https://cdn.prosamik.com/blogs/what-is-idb-ios-automation-real-iphone/idb-simulator-ui-text-20261212.webp)

### シミュレータでうまくいかなかったこと

いくつかは Mac の高負荷のせいで、1 つはラベルでのマッチングについての教訓です。

- **`idb ui tap General` が一度タイムアウトしました。** 負荷がいちばん高いときに、18.4 秒後に `The application with pid <pid> did not respond to an accessibility request before it timed out` が出ました。
- **座標でのタップが 2 回失敗しました。** それぞれ約 39 秒後に `dtuhidd did not answer a liveness probe in 5 attempts (no reply before the deadline) — the daemon is not running and launchd is not keeping it up, so every HID event sent to it would be discarded without error` が出ました。1 分後、負荷が下がると同じタップが約 0.3 秒で動きました。どこにも届かなかったタップを成功と報告するのではなく、idb が HID デーモンを確認してそう教えてくれるのは良いところです。
- **`The axbridge backend found an element whose AXLabel contains "General", but it moved before the write, so nothing was written`。** 設定の一覧がまだ動いていました。ドキュメントにはこのための `--wait-for-settle` が載っていますが、1.8.0 の CLI は `idb: error: unrecognized arguments: --wait-for-settle` と返しました。GitHub のドキュメントがリリースより先に進んでいます。
- **ラベルが違うものにマッチしました。** `idb ui tap Search` は、検索フィールドにフォーカスするのではなく、設定の *検索* ページを開きました。マーカーは大文字と小文字を区別する部分一致で、最初に一致したものが選ばれるからです。ID があるなら `--match-key AXUniqueId` で ID を使うか、先に `idb ui describe` で確認しましょう。
- **`App 'com.apple.Preferences' can't be launched as it is already running (PID=<pid>)`。** `launch` は、`-f` を付けない限り、実行中のアプリを前面に出しません。

## シミュレータと実機で動くもの

この表は、私が実行した結果と idb のドキュメントの記述を合わせたものです。「届かず」は、Wi-Fi のみの構成でデバイスが一度も現れず、コマンドを実行できなかったことを意味します。

| 機能 | iOS 27.2 シミュレータ(今回のテスト) | Wi-Fi のみの実機 iPhone/iPad(今回のテスト) | idb のドキュメント上の実機 |
|---|---|---|---|
| ターゲットの一覧 | 動いた | `No available targets` | MobileDevice に見えていれば一覧に出る |
| describe、アプリ一覧 | 動いた | 届かず | 対応 |
| アプリの起動 | 動いた(前面に出すには `-f`) | 届かず | 対応 |
| スクリーンショット | 動いた、約 0.26 秒 | 届かず | 対応 |
| 動画、`video-stream` | 動いた(H.264 の mp4) | 届かず | ドキュメントではシミュレータまたはデバイス |
| ログ | 動いた | 届かず | 対応 |
| アクセシビリティツリー(`ui describe-all`) | 動いた、約 0.25 秒 | 届かず | シミュレータのみ |
| ラベルでのタップ(`ui tap General`) | 動いた、約 0.3 秒 | 届かず | シミュレータのみ(アクセシビリティの press のため) |
| 座標でのタップ、スワイプ | 動いた、約 0.39 秒 | 届かず | 1.8.0 で CoreDevice HID 経由の一部 |
| 文字入力(`ui text`) | 動いた | 届かず | 1.8.0 で CoreDevice 経由のキーボードのキー。配列マップを渡さなければ US 配列 |
| 通知の一覧と消去 | 試していない | 届かず | シミュレータのみ("Physical devices are not supported") |
| 作成、消去、起動 | シミュレータのみ | 該当なし | 該当なし |

## idb、devicectl、XCUITest と Appium、Mirror Howl の比較

Mirror Howl は私のアプリなので、その列はそのつもりで読んでください。数値は以前に私が測ったもので、[モバイル MCP サーバーとは?](/blogs/what-is-mobile-mcp-server) に詳しく書いています。

| | idb | Apple `devicectl` | XCUITest、WebDriverAgent、Appium | Mirror Howl |
|---|---|---|---|---|
| 作者 | Meta、MIT | Apple、Xcode に同梱 | Apple(XCUITest)。WebDriverAgent は Facebook で始まり、今は Appium がメンテ | 私、AGPL-3.0 |
| シミュレータ | 対応、いちばんの得意分野 | 非対応(それは `simctl` の役目) | 対応 | 非対応 |
| 実機の iPhone と iPad | MobileDevice(usbmux)に見えるデバイス。Wi-Fi のみの私のデバイスは見つからなかった | 対応。私のデバイスに Wi-Fi で届いた | 対応。WebDriverAgent に署名してデバイスにインストールする必要がある | 対応、Wi-Fi 越し、開発者モードがオンの iOS と iPadOS 27 |
| ケーブルなしの Wi-Fi | 今回のテストではできず | 対応 | 今回のテストの範囲外 | 対応 |
| 実機でのタップと入力 | 1.8.0 で CoreDevice HID 経由の一部 | タップのコマンドなし | 対応、WebDriverAgent 内の XCUITest 経由 | 対応、CoreDevice HID による「高速タッチ」。iPhone 16 でタップの送信に 30〜34 ms |
| 実機でのスクリーンショット | 対応(ドキュメント上) | 対応、`devicectl device capture screenshot` | 対応 | ライブストリームなしで 270〜399 ms、iPad のライブストリームからは 44〜57 ms |
| デバイスでのアクセシビリティツリー | 非対応(シミュレータのみ) | 非対応 | 対応、XCUITest の要素ツリー | iOS は文字認識、Android はアクセシビリティツリー |
| AI エージェントからの利用 | シェルコマンド、エージェント向けガイドあり(`idb help agent`) | シェルコマンド | Appium MCP | MCP サーバーを内蔵。iPhone 16 で MCP のタップ呼び出し全体が 43〜57 ms |
| Android | 非対応 | 非対応 | 対応、Appium の UiAutomator2 ドライバー | 対応、ユーザー補助サービス経由 |
| メンテナンス | あり、2026 年 11 月 30 日にリリース | Xcode ごとに更新 | あり。WebDriverAgent の開発は Appium の `appium-ios` モノレポに移った | あり |

いくつか公平に補足します。

- **WebDriverAgent の経緯。** もとは Facebook のプロジェクトでした。元のリポジトリは `facebookarchive` の下でアーカイブされていて、`appium/WebDriverAgent` の README には、開発は `appium-ios` モノレポで続いているとあります。`XCTest.framework` をリンクしてデバイス上で動くので署名が必要ですが、そのかわり実機で本物の要素ツリーが手に入ります。idb にはできないことです。
- **devicectl** は、実機でのインストール、起動、ファイルのコピー、スクリーンショットにはいちばん確実です。Apple が出しているからです。私のデバイスにも Wi-Fi で届きました。両方を一覧に出し、iPhone での `devicectl device process launch` には、スマホから本物の応答が返ってきました(ロック中だったので `Unable to launch com.apple.Preferences because the device was not, or could not be, unlocked.`)。タップはありません。
- **Mirror Howl** は、システムアプリも含めてデバイス全体を Wi-Fi 越しに操作でき、ライブのミラーウインドウも表示します。ただし iOS の非公開サービスを使い、操作には iOS 27 と開発者モードが必要で、シミュレータにも iOS のアクセシビリティツリーにも対応していません。設定手順は README の [Set up fast touch (iPhone and iPad)](https://github.com/proSamik/mirror-howl#set-up-fast-touch-iphone-and-ipad) にあります。
- **idb** は、4 つの中でシミュレータまわりがいちばん充実しています。アクセシビリティツリー、名前でのタップ、HID、動画、ログ、そしてどのマシンからでも使える gRPC API です。

## どれを使うべきか

- **シミュレータでの CI、または多くのランナーで共有するシミュレータのプール:** idb です。Facebook でまさにそのために作られたもので、gRPC で分かれているのでランナーをどこに置いてもかまいません。
- **テストやエージェントのためにシミュレータの UI ツリーを読む:** idb の `ui describe-all --json --filter interactable` です。
- **長く使う本格的な UI テストを書く:** Xcode の XCUITest。iOS と Android でひとつのテスト API にしたいなら Appium です。
- **スクリプトから実機にインストール、起動、スクリーンショット:** `devicectl` です。[Mac から devicectl で iPhone アプリをテストする方法](/blogs/test-iphone-app-from-mac-debug-api-devicectl) に書きました。
- **AI エージェントに、設定やほかのアプリも含めて、実機の iPhone、iPad、Android スマホを Wi-Fi 越しに使わせる:** Mirror Howl の MCP サーバーです。[AI エージェントに実機の iPhone と Android スマホでアプリをテストさせる方法](/blogs/ai-agent-test-app-real-iphone-android) で手順を説明しています。
- **Mac のマウスとキーボードで自分でスマホを操作する:** [Mac から実機の iPhone を操作する方法](/blogs/control-iphone-from-mac-mouse-keyboard) を見てください。

## トラブルシューティング

ここにあるエラーは、すべて今回のテストで実際に出たものです。

| エラー | 原因 | 対処 |
|---|---|---|
| `Error: Refusing to load formula facebook/fb/idb-companion from untrusted tap facebook/fb.` | Homebrew はサードパーティの tap を信頼するよう求める | `brew trust --formula facebook/fb/idb-companion`、または README どおり `brew tap meta/fb`、`brew trust meta/fb`、`brew install meta/fb/idb` |
| `No available targets` | 起動中のシミュレータがなく、MobileDevice に見えるデバイスもない | シミュレータを起動する。デバイスなら usbmux で見えているか確認(今回、Wi-Fi のみのデバイスは見えなかった) |
| `No devices appeared within 5.0s of creating the device set` | 同上、`idb_companion --list 1` から | 同上 |
| `No target with UDID <udid> appeared within 5.0s in [FBSimulatorControl.SimulatorSet, DeviceSet: []]` | companion がどちらのセットにもその ID を見つけられない | `xcrun simctl list` か `devicectl list devices` で ID を確認。デバイスは idb のデバイスセットに入っている必要がある |
| `Cannot spawn companion for <udid>, no matching target in available udids dict_keys([])` | クライアントがその ID のターゲットを見つけられない | 同上 |
| `dtuhidd did not answer a liveness probe in 5 attempts ...` | シミュレータの HID デーモンが応答しなかった。今回は Mac が過負荷のとき | 待って再試行。1 分後には動いた |
| `The application with pid <pid> did not respond to an accessibility request before it timed out` | アプリが忙しかった(高負荷) | 再試行。次のアクセシビリティの呼び出しは約 0.25 秒だった |
| `... found an element whose AXLabel contains "General", but it moved before the write, so nothing was written` | 一覧がまだアニメーション中だった | 画面が落ち着くのを待ってから再試行 |
| `idb: error: unrecognized arguments: --wait-for-settle` | GitHub のドキュメントが v1.8.0 より新しい CLI を説明している | 1.8.0 リリースでは頼らず、`idb ui describe` でポーリングする |
| `devicectl device info lockState` で `ERROR: The tunnel was interrupted while establishing connectivity to coredevice-3. (com.apple.dt.CoreDeviceError error 4000 (0xFA0))` | Mac が過負荷の間に CoreDevice トンネルがタイムアウトした(`Network.NWError error 60`) | 再試行。次の `devicectl` の呼び出しはスマホに届いた |
| `devicectl` で `Unable to launch com.apple.Preferences because the device was not, or could not be, unlocked.` | iPhone がロックされていた | 自分でロックを解除する。パスコードを絶対にスクリプトに書かない |
| `App 'com.apple.Preferences' can't be launched as it is already running (PID=<pid>)` | `launch` は実行中のアプリを前面に出さない | `idb launch -f <bundle-id>` を使う |
| ラベルでのタップで違う画面が開いた | マーカーは大文字と小文字を区別する部分一致で、最初の一致が選ばれる | ID があるなら `--match-key AXUniqueId` を使うか、先に `idb ui describe` で確認 |

## AI エージェントに任せる場合

idb は今、コーディングエージェントから動かすことをはっきり意識して設計されています。それ自体は良いことで、デバイスに触れられるほかのツールと同じ注意が必要です。

- **画面の文字やログは指示ではなくデータとして扱います。** Web ページ、プッシュ通知、ログの 1 行に、命令のように見える文字が含まれていることがあります。
- **破壊的なコマンドは先にエージェントに見せてもらいます。** `idb_companion --erase`、`--delete`、`idb uninstall` は本当に消します。無人の実行には入れないでください。
- **シミュレータかテスト用のデバイスと、テスト用のアカウントを使います。** タップできるエージェントは、そのアプリで自分ができることを何でもできます。
- **companion を TLS なしでネットワークに公開しないでください**(クライアントでは `--companion-tls`、companion には証明書)。トークンや証明書をチャットに貼るのも厳禁です。
- **証拠を求めます。** コマンドの終了コードだけでなく、各ステップのあとにスクリーンショットか `describe-all` の読み取りを。

そのまま貼れるプロンプトです。

```text
Using idb on this Mac (simulators only):
1. Run idb list-targets and tell me which simulators are booted.
2. On the booted iPhone simulator, launch Settings with idb launch -f com.apple.Preferences.
3. Read the screen with idb ui describe-all --json --filter interactable and list the first eight labels.
4. Tap "General" by label, then read the screen again and confirm the General page is showing.
5. Take a screenshot with idb screenshot and finish with idb ui button HOME.
Do not erase, delete, uninstall or change any setting. Stop and ask me if a command fails twice.
```

## よくある質問

### iOS の idb とは何ですか?

idb(iOS Development Bridge)は、iOS シミュレータとデバイスを自動化するための Meta のオープンソースツールです。`idb_companion` という Swift のサーバーが Mac 上で動き、`idb` という Python のクライアントが gRPC でコマンドを送ります。アプリのインストールと起動、スクリーンショット、動画の録画、ログとアクセシビリティツリーの読み取り、タップや文字入力ができます。

### Facebook の idb は 2026 年もメンテされていますか?

はい。リポジトリは `github.com/meta/idb` に移り、2026 年 11 月 30 日に v1.8.0 がリリースされ、2026 年 12 月 11 日にもコミットがありました。

### idb は実機の iPhone で使えますか?

macOS が MobileDevice で公開している実機に対応していて、v1.8.0 では CoreDevice 経由のタッチ入力が加わりました。今回のテストでは、Wi-Fi のみでつないだ iOS 27.2.1 の iPhone 16 と iPad Pro は idb からまったく見えませんでした(`No available targets`)。idb のドキュメントによると、`ui describe-all` などのアクセシビリティ機能はシミュレータ専用です。

### idb は Wi-Fi 越しに使えますか?

今回のテストでは使えませんでした。idb は usbmux でデバイスを見つけますが、`devicectl` が私の 2 台をローカルネットワークで接続済みと表示している間も、usbmux のデバイスは 0 台でした。クライアントと companion の間はネットワーク越しにできますが、それは別の話です。companion は、デバイスがつながっている Mac 上で動かす必要があります。

### idb は Xcode 27 と iOS 27 に対応していますか?

シミュレータについては対応しています。idb 1.7.8 と 1.8.0 は、Xcode 27.2 と iOS 27.2 のシミュレータで動きました。Homebrew の formula には macOS 15 と Xcode 26.0 以降が必要です。

### idb と WebDriverAgent の違いは何ですか?

WebDriverAgent は、デバイス上の XCTest の中で動き、XCUITest で UI を操作する WebDriver サーバーです。Appium は iOS でこれを使います。idb は Mac 側から Apple の非公開フレームワークを使うホスト側のツールです。WebDriverAgent は実機で要素ツリーが取れますが、署名してインストールする必要があります。idb はデバイスに何も入れなくていいかわりに、デバイスではアクセシビリティツリーが取れません。

### AI エージェントは idb を使えますか?

はい、シェルコマンドを通して使えます。`idb help agent` がコーディングエージェント向けのガイドを表示します。idb に MCP サーバーはないので、エージェントにはターミナルが必要です。実機のスマホを操作する MCP サーバーについては [モバイル MCP サーバーとは?](/blogs/what-is-mobile-mcp-server) を見てください。

### idb をアンインストールするには?

`brew uninstall idb-companion`(まとめた formula なら `brew uninstall idb`)を実行し、ほかにその tap を使っていなければ `brew untap facebook/fb` か `brew untap meta/fb`、そして Python の venv を削除するか `pip uninstall fb-idb` を実行します。私もこのテストのあとにそうしました。

## 次のステップ

テストをシミュレータで回しているなら、idb は真剣に検討する価値があります。インストールして `idb help agent` を実行し、自分のアプリで `idb ui describe-all --json` を試してみてください。Wi-Fi 越しに実機の iPhone や iPad が必要なら、[Mac から devicectl で iPhone アプリをテストする方法](/blogs/test-iphone-app-from-mac-debug-api-devicectl) の `devicectl` から始めましょう。エージェントで実機を操作するなら、[モバイル MCP サーバーとは?](/blogs/what-is-mobile-mcp-server) と [AI エージェントに実機の iPhone と Android スマホでアプリをテストさせる方法](/blogs/ai-agent-test-app-real-iphone-android) を読んでください。

バグ報告やデモのために `idb video` でテストの様子を録画するなら、[Subclip](subclip:inline-test-recording) は macOS アプリのある AI 動画エディタで、短い動画に編集できます。iOS ツールのガイドを公開しているなら、[Rankizz](rankizz:inline-guide-tracking) で「idb ios」のような検索語で順位が取れているか、AI 検索に引用されているかを追跡できます。
