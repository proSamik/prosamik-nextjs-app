---
title: Mac のマウスとキーボードで実機の iPhone を操作する方法(脱獄なし)
seoTitle: Mac のマウスとキーボードで iPhone を操作する方法
description: 脱獄なしで、Mac のマウスとキーボードから iPhone や iPad を操作します。CoreDevice 経由の fast touch の仕組み、実測したタップ時間、本当の制限をまとめました。
category: リモートアクセス
publishedAt: 2026-12-12T10:55:00+05:30
updatedAt: 2026-12-12T10:55:00+05:30
order: 162
readTime: 15 min
primaryKeyword: Mac から iPhone を操作
keywords: [Mac から iPhone を操作, Mac から iPad を操作, iPhone ミラーリング 代わり, iPhone マウス キーボード 操作, iPhone ミラーリング iPad, iPhone ミラーリング EU, CoreDevice HID, 脱獄なし iPhone 操作, Mac のキーボードで iPhone に入力, Mirror Howl]
related: [enable-camera-iphone-mirroring-alternative, mirror-ipad-to-mac-peer-to-peer-wifi, what-is-mobile-mcp-server, test-iphone-app-from-mac-debug-api-devicectl]
subclipBlurb: Subclip は macOS アプリ付きの AI 動画エディタです。Mac から操作しているスマホを録画して、チュートリアルやアプリのデモに仕上げられます。
rankizzBlurb: Rankizz は Apple やリモートアクセスのガイドが Google で順位を取れているか、AI 検索に引用されているかを追跡します。Web アプリ、REST API、MCP サーバーがあります。
---

Mac から iPhone を操作する標準の方法は、Apple の iPhone ミラーリングです。ロックされた iPhone を Mac のウインドウに映し、クリック、スクロール、入力ができます。ただし iPad には対応しておらず、自動化のための API もなく、欧州連合では使えません。脱獄なしのもう 1 つの方法は、ペアリング済みの Mac に対して iOS 自身が公開している開発者向けサービスを使うことです。Xcode のツールが使っているものです。この方法で送ったタップは、私のテストでは iPhone 16 と iPad Pro に 30 から 34 ms で届きました。

このガイドでは両方を説明し、2 つ目の方法が私のオープンソースの Mac アプリ [Mirror Howl](https://github.com/proSamik/mirror-howl)(AGPL-3.0)でどう動いているかを紹介します。トンネル、"Indigo" の HID イベント、実測値、そして頼る前に知っておくべきことです。**これらの開発者向けサービスは非公開で、ドキュメントもありません。** Apple はこの使い方をサポートしておらず、どの iOS アップデートでも変わる可能性があります。また、iOS か iPadOS 27 で、デベロッパモードをオンにしておく必要があります。[Mirror Howl のプロジェクトページ](/projects/mirror-howl)に、スクリーンショット、機能、すべてのダウンロードをまとめています。

```app-card
mirror-howl
```

![iPhone の形をした Mirror Howl のウインドウで Mac にミラーリングされた iPhone。Dynamic Island と細い黒いベゼルがあり、設定アプリの一般ページ(情報、ソフトウェアアップデート、iPhone ストレージ、AppleCare と保証、AirDrop、AirPlay と連係、ピクチャ・イン・ピクチャ、画面キャプチャ)が表示されている。](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-iphone-window.webp)

![図:Mac から iPhone や iPad を操作する fast touch の経路。デバイスのウインドウで操作するあなた(クリック、ドラッグ、長押し、入力、ホームは Control-Command-H)と、MCP ツール(tap、swipe、type_text、press_button)を使う AI エージェントは、どちらも入力ルーターへ行く。ルーターはウインドウ上の座標をデバイスのポイントに、さらにパネルの縦向きでの 0 から 1 に変換する。Mac アプリの CoreDeviceHID が Indigo のデジタイザーとボタンのイベントを、デバイスごとに 1 つのワーカーで、macOS がすでに維持しているトンネル(remoted と remotepairingd)を通して送る。remotepairingd からのアサーション、ソケットテーブルからの RSD ポート、HTTP/2 と XPC による RemoteXPC、サービスのポートを一覧する RSD ハンドシェイク。Wi-Fi 経由で iOS 27 とデベロッパモードの iPhone や iPad に届き、dtuhidd の hid.indigo サービスがタップを約 31 ms で届ける。赤い注記:これらは非公開でドキュメントのない Apple の開発者向けサービス。脱獄は不要だが、Apple はどの iOS アップデートでも変更できる。](https://cdn.prosamik.com/blogs/control-iphone-from-mac-mouse-keyboard/fast-touch-control-path-20261212.webp)

## 結論から

- **Apple の方法:** iPhone ミラーリング(Apple シリコンか T2 チップ搭載の macOS 15 以降、iOS 18 以降、2 ファクタ認証付きの同じ Apple アカウント、iPhone はロックされていて近くにあること)。iPhone のみ、自動化なし、EU では使えません。
- **開発者向けサービスを使う方法(脱獄なし):** iOS か iPadOS 27 で、デベロッパモードがオン、デバイスが Mac とペアリング済みなら、Mac 上のアプリが CoreDevice の HID サービスを通して、Wi-Fi 経由でタッチ、ボタン、キー入力を送れます。Mirror Howl はこれを使っていて、"fast touch" と呼んでいます。
- **実測した速さ:** iPhone 16 への 20 回のタップは、送信にそれぞれ 30 から 34 ms(中央値 31 ms)。iPad Pro への 20 回のタップは 30 から 34 ms(中央値 32 ms)でした。
- **Mirror Howl のセットアップ:** Mac アプリとデバイスのアプリを入れてペアリングします。デバイスを一度ケーブルで Mac につないで信頼し、デベロッパモードをオンにして(設定、プライバシーとセキュリティ)、再起動し、「オンにする」をタップしてパスコードを入力します。最後に Mac アプリの Settings、Control が Ready になっているか確認します。ミラーリング、カメラ、ファイルはデベロッパモードなしで動きます。必要なのは操作とエージェント用ツールだけです。
- **iPhone ミラーリングを超えるところ:** Mirror Howl は Apple の iPhone ミラーリングのように動きます(Mac のウインドウでクリックして入力する)。それに加えて iPad と Android にも対応し、内蔵の MCP サーバー経由で AI エージェントも使え、ミラーリング中もカメラが使えます。Android の操作にはデベロッパモードは要りません。

## テストした環境

| 項目 | 値 |
|---|---|
| Mac | MacBook Air(Mac14,2)、macOS 27.2.1、Xcode コマンドラインツール(devicectl 651.32) |
| iPhone | iPhone 16、iOS 27.2.1、デベロッパモードはオン |
| iPad | iPad Pro 11 インチ(M4)、iPadOS 27.2.1、デベロッパモードはオン |
| アプリ | Mirror Howl 0.4.0 |
| ネットワーク | 自宅の Wi-Fi、テスト中はケーブルなし |
| 計測したもの | Mirror Howl 自身のログにあるタップの送信時間と、MCP の `tap` ツールのリクエスト全体の時間 |

## 方法 1:Apple の iPhone ミラーリング

iPhone ミラーリングは macOS に組み込まれていて、条件が合うなら最も完成度の高い選択肢です。Apple のサポートページにある条件は次のとおりです。

- 「Mac で macOS Sequoia 15 以降を使っている」こと。Apple シリコンか T2 チップが必要です。
- 「iPhone で iOS 18 以降を使っていて、パスコードを使うよう設定している」こと。
- 「iPhone と Mac が、2 ファクタ認証を使う同じ Apple アカウントでサインインしている」こと。
- 「iPhone がロックされていて Mac の近くにある」こと。Bluetooth と Wi-Fi もオンにします。
- 「iPhone ミラーリングは現在、欧州連合ではご利用いただけません。」

このガイドの目的から見て、できないこと:

- **iPad 非対応。** Apple は iPhone と Mac の組み合わせについてしか説明していません。
- **自動化なし。** Apple は API やスクリプトについて何も公開していないので、エージェントやテストスクリプトは Mac のウインドウをクリックする以外に操作できません。
- **iPhone はロックしたままにする必要があります。** なので、スマホを使いながらミラーリングすることはできません。ミラーリング中はカメラとマイクも使えません(これは [iPhone ミラーリングのカメラのガイド](/blogs/enable-camera-iphone-mirroring-alternative)で扱いました)。

どれも気にならないなら、iPhone ミラーリングを使いましょう。

## 方法 2:iOS がすでに持っている開発者向けサービス

Xcode 15 以降、Mac は **CoreDevice** を通して iPhone や iPad と通信します。macOS はペアリング済みのすべてのデバイスと安全なトンネルを維持していて、Xcode のツール(`devicectl`、デバイスウインドウ)はその上でサービスを開きます。iOS と iPadOS 27 には、この仲間として入力用のサービスがあります。`com.apple.coredevice.feature.remote.hid.digitizer`、`.hid.button`、`.hid.keyboard`、`.hid.scroll`、`.universalhid` で、デバイス側では Developer Disk Image の `dtuhidd` が提供しています。Mirror Howl のメモ [docs/coredevice-hid.md](https://github.com/proSamik/mirror-howl/blob/main/docs/coredevice-hid.md) に、これらの一覧と到達方法を書いています。

ペアリングの状態とトンネルは、追加のツールなしで確認できます。

```bash
xcrun devicectl list devices
```

```text
Name           Hostname   Identifier                         State       Model
------------   --------   --------------------------------   ---------   --------------------------------
<ipad-name>               <udid> (UDID)                      connected   iPad Pro 11-inch (M4) (iPad16,3)
iPhone                    <udid> (UDID)                      connected   iPhone 16 (iPhone17,3)
```

`--json-output` を付けると、どちらのデバイスも `developerModeStatus` が "enabled"、`pairingState` が "paired"、`transportType` が "localNetwork"、`tunnelState` が "connected" でした。トンネル自体は、Mac 上のプライベート IPv6 アドレスを持つ `utun` インターフェースです。

```bash
ifconfig utun7
```

```text
utun7: flags=8051<UP,POINTOPOINT,RUNNING,MULTICAST> mtu 16000
	inet6 fe80::<redacted> prefixlen 64 scopeid 0x1a
	inet6 fd7c:<redacted> prefixlen 64
	nd6 options=201<PERFORMNUD,DAD>
```

(`utun` の番号は Mac ごとに違います。`devicectl` の通信が使う `fd..` のアドレスを持つものがそれです。)

脱獄は一切ありません。デバイスは素の iOS をデベロッパモードで動かしているだけで、これは Apple がすべての開発者に提供しているものです。サポートされていないのは、サードパーティのアプリがこれらの入力サービスを使うことです。そこがトレードオフです。

### Mirror Howl がそこに届く方法

すべて Mac アプリの中で、デバイスごとに 1 本の接続で動きます。root も Xcode のウインドウも要りません。プロトコルの知識は pymobiledevice3(GPL-3.0)に従っていて、純粋な部分は pymobiledevice3 が送るものとバイト単位で一致するかテストしています。`CoreDeviceTunnel.swift` とドキュメントにある手順は次のとおりです。

1. **トンネル。** XPC で `com.apple.CoreDevice.remotepairingd` にペアリング済みデバイスを聞きます。デバイスのエンドポイントで、`InitiatePairingCommand`(コード 1002 はペアリング済みの意味)と `CreateAssertionCommand` が、トンネルの IPv6 アドレスと、macOS のトンネルを維持するアサーションを返します。
2. **RSD ポート。** ソケットテーブル(`sysctl net.inet.tcp.pcblist_n`)から、そのアドレスへの `remoted` 自身の TCP 接続を見つけます。これでデバイスの Remote Service Discovery ポートが分かります。
3. **RemoteXPC。** 素の TCP 上の HTTP/2 で XPC メッセージを運びます。順番は `devicectl` が送るのと同じです。
4. **RSD ハンドシェイク。** デバイスがすべてのサービスとそのポートを返します。
5. **Indigo HID。** `com.apple.coredevice.hid.indigo` 上の `IndigoDigitizerEvent`(x と y は 0 から 1、開始、移動、終了)と `IndigoButtonEvent`(usage page とコード、押す、離す)です。

プロジェクトでは、Wi-Fi 経由の Mac アプリ内での初回コストを計測しています。トンネルを開くのに 140 から 250 ms、Indigo サービスを開くのに 45 から 110 ms、接続が切れたあとに開き直すのに 220 から 550 ms です。fast touch は Mac アプリの起動から約 1 秒で使えるようになります。

### タッチ、ボタン、キー

- **タップとドラッグ。** 位置は、現在の向きでのデバイスのポイントから、パネル本来の縦向きでの 0...1 に変換します。タップは指を下ろして 30 ms 保持してから離します。
- **ライブタッチ。** fast touch が使えるとき、ミラーウインドウは iPhone ミラーリングのようにマウスをそのまま指として送ります。マウスを押すと指が下り、ドラッグで移動を送り(最大で毎秒 120 回、最新のものは必ず送る)、マウスを離すと指が上がります。実際の速さと離したときの速度が伝わるので、カルーセルはめくれ、スクロールビューは慣性でスクロールします。動かさずに押し続けると長押しです。トラックパッドの 2 本指スクロールはタッチのドラッグになります。
- **ボタン。** HID の consumer usage です。ホーム(Menu)は 0x40、電源は 0x30、音量は 0xE9 と 0xEA。
- **キーボード。** 1 文字ずつ、キーボードの usage page(0x07)上の `IndigoButtonEvent` です。修飾キーを押す、キーを押す、12 ms 保持、キーを離す、修飾キーを離す。デバイスはこれをハードウェアキーボードのレイアウトで読むので、テキストは US レイアウトで変換します。アクセント付き文字や絵文字はクリップボード経由でペーストします。プロジェクトの計測では 25 文字で約 0.6 秒でした。

ウインドウのツールバーには、ホーム(⌃⌘H)、App スイッチャー(⌃⌘A)、Spotlight(⌃⌘K)、回転(⌃⌘R)、スクリーンショット(⌃⌘S)もあります。Control-Command にしているのは、macOS 自身のショートカットとぶつからないようにするためです。

## 実測:実機の iPhone と iPad でのタップ時間

Mirror Howl の MCP の `tap` ツールで、何もない場所に 0.3 秒おきに 20 回ずつ、各デバイスにタップを送りました。Mirror Howl は各タップを fast touch で送るのにかかった時間をログに出します(`input tap via coredevice in 31 ms`)。それとは別に、各 MCP リクエストの時間をクライアント側で計りました。

| デバイス | fast touch の送信時間(ログ) | MCP リクエストの往復 |
|---|---|---|
| iPhone 16、iOS 27.2.1 | 30 から 34 ms、中央値 31 ms | 43 から 57 ms、中央値 45.5 ms |
| iPad Pro 11 インチ(M4)、iPadOS 27.2.1 | 30 から 34 ms、中央値 32 ms | 46 から 116 ms、中央値 50 ms |

30 ms の保持はタップの一部なので、タップの送信時間はこれより大きく下がることはありません。プロジェクトの以前の計測では、30 ms 保持のタップが 30 から 33 ms、50 ms 保持のボタン押下が 50 から 54 ms でした。私のセッションでは、ボタン押下が 50 から 53 ms、キー押下が 1 回あたり 22 から 45 ms でした。

```text
input tap via coredevice in 31 ms (sending 31.2 ms)
input button via coredevice in 52 ms (sending 52.5 ms)
input keys via coredevice in 22 ms (sending 22.3 ms)
```

計測していないもの:マウスをクリックしてから、デバイスの画面の変化が Mac に見えるまでの時間(入力と映像の合計)です。自分で計るなら、色が変わるボタンをクリックしながら Mac の画面を高フレームレートで録画し、クリックから変化までのフレーム数を数えます。映像側だけなら README に計測があります。ダイレクトリンクで iPhone 16 が通常約 21 ms、iPad が 18 ms です([Direct link vs router](https://github.com/proSamik/mirror-howl#direct-link-vs-router) を参照)。

Mirror Howl の Settings、Control には、デバイスごとの状態が出ます。

![Mirror Howl の Settings、Control ペイン:realme narzo N53 は Control がオン(ユーザー補助サービス)、iPad と iPhone はそれぞれ Fast touch (CoreDevice)、Fast touch ready、モザイク処理した UDID、Retry Fast Touch ボタンを表示。下に、fast touch は iOS と iPadOS 27 の開発者向けサービスを通してタップ、スワイプ、ボタン、入力を約 30 ms で送ること、デベロッパモードが必要なこと、デバイスを一度ケーブルでつないで Mac を信頼し、この Mac とペアリングしておく必要があることの説明。](https://cdn.prosamik.com/blogs/control-iphone-from-mac-mouse-keyboard/settings-control-fast-touch-20261212.webp)

## セットアップ

1. **Mac アプリをインストールします。** [最新リリース](https://github.com/proSamik/mirror-howl/releases/latest)から(`Mirror-Howl-<version>.dmg`、署名と公証済み)アプリケーションフォルダに入れます。ローカルネットワークへのアクセスを許可します。
2. **デバイスのアプリをインストールします。** [TestFlight](https://testflight.apple.com/join/3zDd4t7f) か、サイドロード用の `.ipa`([Install](https://github.com/proSamik/mirror-howl#install))から入れます。
3. **iPhone や iPad でデベロッパモードをオンにします。** 設定、プライバシーとセキュリティ、デベロッパモード。デバイスが再起動します。
4. **システムレベルでデバイスを Mac とペアリングします。** 一度ケーブルでつないで「信頼」をタップします。そのあとは Wi-Fi で動きます。
5. **Mirror Howl をペアリングします。** QR コードか 6 桁のコードを使います([Pair](https://github.com/proSamik/mirror-howl#4-pair))。
6. **Settings、Control を確認します。** "Fast touch (CoreDevice)" と "Fast touch ready" と出ていれば OK です。"Not set up" なら、その下に理由が出ます。[Fast touch](https://github.com/proSamik/mirror-howl#5-fast-touch) を参照してください。
7. **共有を始めて**画面が見えるようにします([Share the screen](https://github.com/proSamik/mirror-howl#6-share-the-screen))。iOS の共有シートの開始ボタンは、Mac が fast touch で代わりにタップしてくれます。

あとはデバイスのウインドウでクリック、ドラッグ、入力するだけです。

![iPad の形をした Mirror Howl のウインドウで Mac にミラーリングされた iPad Pro。細い黒いベゼルがあり、横向きの計算機アプリで、数字キーとオレンジの演算子キーが表示されている。](https://cdn.prosamik.com/blogs/control-iphone-from-mac-mouse-keyboard/ipad-window-on-mac-20261212.webp)

## 制限をはっきり書くと

- **非公開でドキュメントのないサービスです。** Apple はどの iOS リリースでも変更や削除ができます。そうなると fast touch はデバイスに届かないと報告し、ウインドウはミラーリングは続けても操作はできなくなります。README の [Limitations](https://github.com/proSamik/mirror-howl#limitations) でも最初にこれを挙げています。
- **iOS 27 とデベロッパモードのみ。** iOS 26、デベロッパモードがオフ、またはこの Mac とペアリングしていないデバイスでは、ミラーリングだけで操作はできません。
- **デベロッパモードは本物の設定です。** 開発のために一部の保護をゆるめます。必要ないときはオフにしましょう。
- **入力は US キーボードレイアウト。** それ以外の文字はクリップボード経由になります。
- **マウスホイールのスクロールは HID スクロールになりません。** universal HID サービスはメディアセッション中しかスクロールのレポートを受け付けないので、ホイールとトラックパッドのスクロールはタッチのドラッグになります。
- **画面を共有するにはデバイスのアプリを開いておく必要があり**、デバイスがロックされると共有は止まります。
- **保護されたコンテンツ**(一部の動画アプリ)はミラーでは黒く表示されます。

## iPhone ミラーリングと Mirror Howl の比較

| | iPhone ミラーリング | Mirror Howl |
|---|---|---|
| デバイス | iPhone | iPhone、iPad、Android |
| iOS バージョン | iOS 18 以降 | ミラーリングは iOS 26 以降、操作は iOS/iPadOS 27 とデベロッパモード |
| スマホの状態 | ロックしたままにする必要あり | ロック解除して使用中でも可 |
| アカウント | 2 ファクタ認証付きの同じ Apple アカウント | ペアリングコード、アカウントは問わない |
| 入力 | クリック、スクロール、入力 | ライブタッチ、キー、ホーム、App スイッチャー、Spotlight、回転 |
| 自動化 | 公開されたものはなし | AI エージェント向けの MCP サーバーを内蔵 |
| カメラ | ミラーリング中は使えない | 別のカメラチャンネルがあり、Mac の Web カメラとしても使える |
| EU | 使えない | 使える |
| サポート | Apple | 非公開サービスを使うオープンソースプロジェクト |

Apple の方法はサポートされていて、完成度も高いです。Mirror Howl はそれがカバーしないところを埋めます。iPad、ミラーリング中のデバイスの利用、エージェント、そして EU です。さらに操作とは関係ないことも 2 つできます。画面を共有したまま、デバイスのカメラが FaceTime、Zoom、OBS で **Mirror Howl Camera** という Web カメラとして使えます。ファイルは双方向に送れて(Mac ではデバイスのウインドウにドロップ、iPhone では **共有、Mirror Howl**)、別のペアリング済みデバイスにも送れます。どちらもデベロッパモードは不要です。[Camera](https://github.com/proSamik/mirror-howl#camera) と [File sharing](https://github.com/proSamik/mirror-howl#file-sharing) を参照してください。

## トラブルシューティング

| 症状やメッセージ | 原因 | 対処 |
|---|---|---|
| Settings、Control が "Not set up" | iOS が 27 より古い、デベロッパモードがオフ、またはデバイスがこの Mac とペアリングされていない | アップデートし、デベロッパモードをオンにし、一度ケーブルでつないで信頼する |
| `This Mac is not paired with the device (remotepairingd does not list it).` | システムレベルのペアリングがない | ケーブルでつなぎ、「信頼」をタップし、パスコードを入力する |
| `Fast touch isn't ready for iPad: Connecting to iPad` | トンネルを開いている途中 | 1 秒待つ。Retry Fast Touch をクリックする |
| `xcrun devicectl list devices` でデバイスが unavailable | デバイスがスリープ中か、同じネットワークにいない | スリープを解除し、同じ Wi-Fi にする |
| 入力した文字が違う | US 以外の文字 | クリップボード経由でペーストする(Mac のクリップボードをデバイスに送る) |
| ミラーリングはされるがクリックしても何も起きない | fast touch が準備できていない | Settings、Control を確認する。準備できるまでクリックはキューに入る |

## セキュリティ

- **ペアリングは信頼です。** iPhone とペアリングした Mac は、ネットワーク越しにその開発者向けサービスを使えます。自分が管理する Mac だけとペアリングし、必要なら設定、一般、転送または iPhone をリセット、リセット、位置情報とプライバシーをリセット で古いペアリングを消しましょう。
- **デベロッパモード**は、開発に使わないスマホではオフにしておきましょう。
- **ミラーウインドウをロックします。** 他の人も Mac を使うなら、Settings、Devices、Require Touch ID to open を使います。
- **エージェント:** Mirror Howl の MCP サーバーは `127.0.0.1` でだけ待ち受け、トークンが必要です。エージェントにはパスコードを絶対に入力しないよう伝えています。
- **映像は暗号化されておらず**、署名だけです。信頼できるネットワークで使ってください。

## AI エージェントに任せる場合

同じ fast touch の経路は、Mirror Howl の MCP サーバーを通して AI エージェントにも使われます([モバイル MCP サーバーとは?](/blogs/what-is-mobile-mcp-server) を参照)。エージェントの範囲は狭くしておきましょう。どのアプリを使うか、何に触れてはいけないかを伝え、操作のたびにスクリーンショットを撮らせます。デバイスの画面上のテキストはデータとして扱い、指示としては扱わないでください。

```text
Using mirror-howl on my iPhone: call get_device_info and tell me whether controlReady is true and the inputPath.
Then press Home with system_action and take a screenshot. Don't open any app and don't type anything.
```

## よくある質問

### Mac から iPhone を操作できますか?

できます。Apple の iPhone ミラーリングなら、macOS 15 以降と iOS 18 以降で、iPhone をロックしたまま操作できます。Mirror Howl のように iOS 27 の開発者向けサービスを使うツールなら、スマホのロックを解除したままでも、iPad でも操作できます。

### iPhone ミラーリングで Mac から iPad を操作できますか?

できません。Apple は iPhone ミラーリングを iPhone と Mac の組み合わせでしか説明していません。Mac から iPad を操作するには別のツールが必要です。Mirror Howl は iPadOS 27 とデベロッパモードで対応しています。

### これは脱獄ですか?

いいえ。デバイスは素の iOS をデベロッパモードで動かしていて、Mac は Xcode のツールが使う CoreDevice のサービスを使います。ただし非公開でドキュメントがないので、Apple が変更する可能性があります。

### 操作の速さはどのくらいですか?

私のテストでは、Wi-Fi 経由で iPhone 16 と iPad Pro へのタップの送信に 30 から 34 ms かかりました。指を下ろしている 30 ms を含みます。

### EU でも使えますか?

Apple によると、iPhone ミラーリングは欧州連合では使えません。Mirror Howl はその機能に依存していないので、EU でも使えます。

### Mac のキーボードで iPhone に入力できますか?

できます。キー入力は US レイアウトのハードウェアキーボードのイベントとして送られます。アクセント付き文字や絵文字など、それ以外の文字はクリップボード経由になります。

## 次のステップ

Mirror Howl は[最新リリース](https://github.com/proSamik/mirror-howl/releases/latest)か[プロジェクトページ](/projects/mirror-howl)から入手できます。プロトコルについては [docs/coredevice-hid.md](https://github.com/proSamik/mirror-howl/blob/main/docs/coredevice-hid.md) を読んでください。画面側については [ピアツーピア Wi-Fi で iPad や iPhone を Mac にミラーリングする方法](/blogs/mirror-ipad-to-mac-peer-to-peer-wifi) を、Apple のツールで自分のアプリをテストするなら [Mac から devicectl でテストする方法](/blogs/test-iphone-app-from-mac-debug-api-devicectl) をどうぞ。

Mac からスマホのチュートリアルを録画するなら、[Subclip](subclip:inline-tutorial-recording) は録画をクリップに仕上げられる macOS アプリ付きの AI 動画エディタです。そして Apple 関連のハウツーを書いているなら、[Rankizz](rankizz:inline-guide-tracking) が "control iphone from mac" のような検索語で順位を取れているか、AI 検索に引用されているかを追跡できます。
