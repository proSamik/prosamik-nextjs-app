---
title: iPhone ミラーリングや AirDrop のように、ピアツーピア Wi-Fi で iPad や iPhone を Mac にミラーリングする方法
seoTitle: ピアツーピア Wi-Fi で iPad や iPhone を Mac にミラーリングする方法
description: AirDrop が使うピアツーピア Wi-Fi の AWDL で、iPad や iPhone を Mac にミラーリングする方法。ReplayKit の映像経路、実際の awdl0 の出力、遅延の実測値を紹介します。
category: リモートアクセス
publishedAt: 2026-12-12T11:00:00+05:30
updatedAt: 2026-12-12T11:00:00+05:30
order: 163
readTime: 15 min
primaryKeyword: iPad Mac ミラーリング
keywords: [iPad Mac ミラーリング, iPhone Mac ミラーリング, AWDL ピアツーピア Wi-Fi, ルーターなし iPad Mac ミラーリング, iPad 画面ミラーリング Mac アプリ, ReplayKit ブロードキャスト拡張 Mac, 低遅延 画面ミラーリング iPad, AirPlay iPad Mac 代わり, Sidecar ミラーリング 違い, Mirror Howl]
related: [control-iphone-from-mac-mouse-keyboard, enable-camera-iphone-mirroring-alternative, best-ways-mirror-control-android-phone-from-mac, what-is-mobile-mcp-server]
subclipBlurb: Subclip は macOS アプリのある AI 動画エディタです。Mac にミラーリングした iPad や iPhone の画面を録画して、アプリのデモに編集できます。
rankizzBlurb: Rankizz は Apple のハウツーガイドが Google で順位を取れているか、AI 検索に引用されているかを追跡します。Web アプリ、REST API、MCP サーバーがあります。
---

iPad を Mac にミラーリングするには、Mac への AirPlay(コントロールセンター > 画面ミラーリング で Mac を選ぶ)を使うか、画面を映像として送るアプリを使います。そうしたアプリにとっていちばん速い経路は、AirDrop や連係機能が使っているものです。Apple のピアツーピア Wi-Fi のリンクである AWDL で、ルーターを通さずに iPad から Mac へ直接送ります。同じデバイスで比べると、ミラーリングしたフレームの最悪の遅延がルーター経由より約 4 分の 1 になりました。

この記事では、その仕組みを [Mirror Howl](https://github.com/proSamik/mirror-howl) で説明します。Mirror Howl は私が作ったオープンソース(AGPL-3.0)の Mac アプリです。Apple の iPhone ミラーリングのように(Mac のウインドウでクリックや入力ができる)動きますが、iPad と Android にも対応し、内蔵の MCP サーバーで AI エージェントにデバイスを使わせることができ、ミラーリング中もカメラが使えます。iPad 上の ReplayKit のブロードキャスト拡張、AWDL のリンクと `ifconfig` で Mac から確認する方法、プロジェクトの README にある遅延の実測値、そして実機の iPad Pro で見たこと(いつの間にかルーター経由のままになっていたときのことも含めて)を取り上げます。スクリーンショット、機能、すべてのダウンロードは [Mirror Howl のプロジェクトページ](/projects/mirror-howl) にまとめてあります。

```app-card
mirror-howl
```

![iPhone の形をした Mirror Howl のウインドウで、Mac にミラーリングされた iPhone。Dynamic Island と細い黒いベゼルがあり、設定アプリの一般のページに、情報、ソフトウェアアップデート、iPhone ストレージ、AppleCare と保証、AirDrop、AirPlay と連係、ピクチャ・イン・ピクチャ、画面キャプチャが表示されています。](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-iphone-window.webp)

![図:3 つのネットワーク経路。Direct(デフォルト):ピアツーピア Wi-Fi で 1 ホップ。iPhone や iPad のブロードキャスト拡張から、AirDrop のリンクである AWDL を通って、Mac の Mirror Howl に直接届きます。iPad は通常 18 ms、最悪 5% で 24 ms。iPhone は通常 21 ms、最悪 5% で 29 ms。Router:2 ホップ。無線で Wi-Fi ルーターに届き、ルーターがキューに入れて再送し、ほかのすべてのデバイスと共有されたあと、もう一度無線で Mac へ。iPad は通常 24 ms、最悪 5% で 98 ms。iPhone は通常 34 ms、最悪 5% で 110 ms。Android:AWDL がないので、常にルーター経由の 2 ホップ。realme narzo N53、Android 15、UDP で通常約 16 ms、最悪 5% で約 60 ms。注記:ルーター経由ではすべてのフレームが 2 回無線を渡り、キューで待つので、最悪のフレームは約 4 倍遅れます。直接のリンクが 3 秒以内に準備できなければルーターが予備として使われ、直接のリンクは 1 分ごとに再試行されます。](https://cdn.prosamik.com/blogs/mirror-ipad-to-mac-peer-to-peer-wifi/network-paths-20261212.webp)

## 結論から

1. **インストールなし:** iPad でコントロールセンターを開き、画面ミラーリングをタップして Mac を選びます(Mac への AirPlay)。見せるだけなら十分ですが、Mac からは操作できません。
2. **操作もしたい、iPhone だけ:** Apple の iPhone ミラーリング(macOS 15 以降、iOS 18 以降、iPhone はロック状態)。iPad には対応していません。
3. **iPad でも iPhone でも、ピアツーピアで、操作も:** Mirror Howl です。[最新リリース](https://github.com/proSamik/mirror-howl/releases/latest) から Mac アプリを、[TestFlight](https://testflight.apple.com/join/3zDd4t7f) からデバイス用アプリを入れ、ペアリングして **Start Sharing** をタップします。Settings の Connection は **Direct**(デフォルト)のままにし、両方の Wi-Fi をオンにしておきます。映像のために同じネットワークにいる必要はありませんが、ペアリングと操作には使います。

iPad Pro 11 インチ (M4) で直接のリンクを使って実測した値は、スワイプ中の画面から画面までで通常 18 ms、最悪 5% で 24 ms でした。

## テスト環境

| 項目 | 値 |
|---|---|
| Mac | MacBook Air (Mac14,2)、macOS 27.2.1 |
| iPad | iPad Pro 11 インチ (M4)、iPadOS 27.2.1 |
| iPhone | iPhone 16、iOS 27.2.1(接続経路のみ) |
| アプリ | Mirror Howl 0.4.0 |
| ネットワーク | 自宅の Wi-Fi ルーター、2.4/5 GHz、ほかのデバイスも接続中 |
| 遅延の数値 | Mirror Howl の README([Direct link vs router](https://github.com/proSamik/mirror-howl#direct-link-vs-router))から。ログの行と `ifconfig` の出力は私のセッションのもの |

## AWDL とは何か、正直に

AWDL(Apple Wireless Direct Link)は、Apple 独自のピアツーピア Wi-Fi です。2 台の Apple デバイスが、アクセスポイントなしに Wi-Fi の無線で直接話します。その間も、それぞれは普段の Wi-Fi ネットワークにつながったままです。Apple のプラットフォームセキュリティガイドでは、AirDrop は Bluetooth Low Energy と "Apple-created peer-to-peer Wi-Fi technology"(Apple が作ったピアツーピア Wi-Fi 技術)を使うと説明されています。AirPlay のピアツーピアや連係機能も、同じ種類のリンクを使います。

本当のことなのに、よく誤解されている点がいくつかあります。

- **プロトコルとしては文書化されていません。** Apple は AWDL の仕様を公開していません。研究者がリバースエンジニアリングしました(Open Wireless Link プロジェクト)が、アプリが AWDL を直接話すことはありません。
- **アプリは Network フレームワーク経由で使います。** アプリが Bonjour のブラウザ、リスナー、接続に `includePeerToPeer = true` を設定すると、システムが AWDL を使うことがあります。Mirror Howl の Mac 側のリスナーはまさにそうしていて("Advertise and accept over peer-to-peer Wi-Fi (AWDL) too, like Continuity")、iPad 側では Direct の設定が映像の接続にピアツーピア以外のインターフェイスをすべて禁止し、iOS が代わりにルーターを選べないようにしています。
- **無線は共有です。** 同じ Wi-Fi の無線が AWDL と普段の Wi-Fi の接続の両方を運ぶので、AWDL が動いている間は通信時間を分け合います(調べた研究者は、スケジュールに沿ってチャンネルを切り替えていると説明しています)。ネットワークに参加していなくても、両方のデバイスで Wi-Fi をオンにしておく必要があるのはそのためです。
- **Apple 専用です。** Android には同じようなものがないので、Android は常にルーターを通ります。

### Mac で AWDL を見る

Mac では、AWDL は `awdl0` というネットワークインターフェイスです。私の Mac のものを、MAC アドレスとアドレスを隠して載せます。

```bash
ifconfig awdl0
```

```text
awdl0: flags=8863<UP,BROADCAST,SMART,RUNNING,SIMPLEX,MULTICAST> mtu 1500
	options=6460<TSO4,TSO6,CHANNEL_IO,PARTIAL_CSUM,ZEROINVERT_CSUM>
	ether <redacted>
	inet6 fe80::<redacted>%awdl0 prefixlen 64 scopeid 0xd
	nd6 options=201<PERFORMNUD,DAD>
	media: autoselect
	status: active
```

`status: active` はリンクが動いているという意味です。持っているのは IPv6 のリンクローカルアドレス(`fe80::`)だけなので、相手は IP ではなく Bonjour で見つけます。最近の macOS では、その横に `llw0` というインターフェイスも表示されます。

インターフェイスのバイト数のカウンターを見れば、何かが使ったかどうかわかります。

```bash
netstat -I awdl0 -b
```

```text
Name       Mtu   Network       Address            Ipkts Ierrs     Ibytes    Opkts Oerrs     Obytes  Coll
awdl0      1500  <Link#13>   <redacted>         6477047     0 7529875974   921139     0  739904123     0
```

前回の起動以来、私の Mac には `awdl0` で約 7.5 GB が届いていました。ほとんどはミラーリングの映像です。

Mirror Howl のログには、接続ごとにインターフェイスの名前が出ます。iPad でアプリを開いて共有を始めたときのものです。

```bash
/usr/bin/log show --last 10m --info --predicate 'subsystem == "MirrorHowl" AND category == "network"' --style compact
```

```text
accepted connection from fe80::<device>%awdl0
peer connected over peer-to-peer (awdl0)
iPad app connected over peer-to-peer (awdl0)
UDP video from fe80::<device>%awdl0 gets through; using it
iPad broadcast connected over peer-to-peer (awdl0)
video latency p50 12 ms p95 18 ms (UDP p50 12 p95 18), now UDP, peer-to-peer (awdl0), HEVC, 1918x1322, 0.5 Mbps
```

(zsh では `/usr/bin/log` を使ってください。`log` だけだとシェルの組み込みコマンドになります。)

## 映像が iPad から Mac に届くまで

![図:映像の経路。iPhone や iPad では、ブロードキャスト拡張が ReplayKit の画面フレームを受け取り、ハードウェアエンコーダー(HEVC、だめなら H.264、リアルタイム、B フレームなし)でエンコードし、データグラムに分けてそれぞれ HMAC-SHA256 で署名し、AWDL 越しに UDP で送ります。Mac では、UDP のレシーバーが署名を確認してフレームを組み立て直し、VideoToolbox がハードウェアでデコードし、最新のフレームをすぐに表示して遅れたフレームは捨てます。データが欠けるとキーフレームを要求し、Mac は毎秒欠損を報告してビットレートを調整します。これはペアリング、デバイス情報、時刻同期のために常に開いている TCP の制御接続で行います。Android も同じ経路で、MediaProjection、静止画面では最後のフレームを毎秒 4 回描き直す OpenGL のレンダラー、MediaCodec を通り、Wi-Fi ルーターを経由します。予備の手段:UDP が通らなければ TCP で映像を送る。3 秒以内に直接のリンクができなければルーターを使い、直接のリンクは 1 分ごとに再試行。3 MB を超えて溜まったら次のキーフレームまでフレームを捨てる。](https://cdn.prosamik.com/blogs/mirror-ipad-to-mac-peer-to-peer-wifi/video-path-20261212.webp)

README の [video path](https://github.com/proSamik/mirror-howl#the-video-path) のセクションを短くまとめるとこうです。

1. **ReplayKit のブロードキャスト拡張。** Start Sharing をタップすると、iOS の共有シート("Everything on your screen, including notifications, will be recorded")が開き、Mirror Howl のブロードキャスト拡張が始まります。画面の共有中、アプリを切り替えても iOS が動かし続ける小さなプロセスです。iOS が決めたサイズで画面のフレームをすべて受け取ります。テストの iPad ではパネルの 2420 x 1668 ではなく 1918 x 1322 で、フレームは画面が変わったときだけ届きます。
2. **ハードウェアエンコーダー。** リアルタイムの HEVC で B フレームなし(HEVC が始められないときは H.264)、低遅延、適応ビットレートです。画面が変わらなくなると、最後のフレームをくっきりしたキーフレームとしてもう一度送るので、静止画面がぼやけたままになることはありません。
3. **署名つきの UDP データグラム。** 各フレームをデータグラムに分け、それぞれに署名(HMAC-SHA256)するので、ネットワーク上のほかの誰もフレームを注入できません。映像は暗号化されていません。
4. **Mac。** 署名を確認し、組み立て直し、VideoToolbox でハードウェアデコードし、最新のフレームをすぐに表示して遅れたものは捨てます。データが欠けると新しいキーフレームで応え、ビットレートは Mac が毎秒報告する欠損に合わせます。
5. **並行する TCP。** ペアリング、デバイス情報、制御のメッセージのために TCP の接続を開いたままにし、UDP が通らないときは映像もこちらで運びます。

ブロードキャスト拡張は軽量です。iPad で始まった直後の Mirror Howl のログは "broadcast extension memory 10 MB, peak 10 MB" で、しばらくあとでは 11 MB、ピーク 15 MB でした。

![Mirror Howl が画面を共有している間の iPad の画面共有のパネル。画面上のすべて(通知を含む)が収録されるという注意、赤い収録アイコン、画面共有、00:39 のタイマー付きの Mirror Howl、共有を停止。](https://cdn.prosamik.com/blogs/mirror-ipad-to-mac-peer-to-peer-wifi/ipad-screen-sharing-panel-20261212.webp)

## 遅延の実測:直接のリンクとルーター

README から。同じデバイスとネットワークで、40 秒間スワイプし続けて画面から画面までを測ったものです(直接は 0.4 リリース向けに測り直し、ルーターは以前の測定)。

| デバイス | 直接、通常(p50) | 直接、最悪 5%(p95) | ルーター、通常(p50) | ルーター、最悪 5%(p95) |
|---|---|---|---|---|
| iPad Pro 11 インチ (M4) | 18 ms | 24 ms | 24 ms | 98 ms |
| iPhone 16 | 21 ms | 29 ms | 34 ms | 110 ms |

README の言葉では "Through the router the typical delay is about 1.5 times higher and the worst frames are about 4 times later, which shows as stutter while scrolling. The router is still the fallback when the direct link is not ready."(ルーター経由では通常の遅延が約 1.5 倍、最悪のフレームは約 4 倍遅れ、スクロール中のカクつきとして現れる。直接のリンクが準備できていないときは、今もルーターが予備になる)とあります。

比較として、"A realme narzo N53 with Android 15 measured about 16 ms typical and about 60 ms worst 5% over UDP (5-second windows: 11 to 18 ms and 51 to 98 ms)."(Android 15 の realme narzo N53 は、UDP で通常約 16 ms、最悪 5% で約 60 ms。5 秒ごとの区間では 11〜18 ms と 51〜98 ms)とあります。Android には AWDL がないので、このスマホは常にルーターを使います。

見るべきなのは最悪 5% の数字です。通常のフレームはどちらでも速く、スクロールをカクつかせるのは、ルーターのキューでほかの通信の後ろに詰まったフレームです。

### 私のセッションで見たこと

これはベンチマークではありません(40 秒のスワイプテストではなく、画面はほとんど静止していました)が、実際のネットワークでの 2 つの経路がわかります。

- **直接(awdl0)、iPad、操作は少なめ:** 5 秒ごとのログの区間で p50 は 11〜13 ms、p95 は 13〜18 ms。ときどき p95 が 155〜179 ms に跳ねました。
- **ルーター(en0)、iPad、Mac アプリの再起動後:** 数分間、p50 は 13〜15 ms、p95 は 22〜34 ms。

知っておく価値があるのは 2 つ目の行です。セッションの途中で Mac アプリを更新して起動し直すと、iPad のブロードキャストはルーター経由で再接続し、約 15 分後もそのままでした。一方 iPhone は直接のリンクでつながっていました。Settings の Devices にははっきりそう出ていました。

![Mirror Howl の Settings の Devices ペイン。realme narzo N53 は Connected Wi-Fi router、iPad は Connected Wi-Fi router、iPhone は Connected Direct (peer-to-peer)。Pair New Device ボタン、Appearance は System、Connection は Direct (recommended) で、Direct は AirDrop のようにピアツーピア Wi-Fi でデバイスをこの Mac につなぎ、Router は Wi-Fi ネットワークを通るという注記。Start sharing when a device first connects はオン。](https://cdn.prosamik.com/blogs/mirror-ipad-to-mac-peer-to-peer-wifi/settings-devices-connection-20261212.webp)

README によると、直接のリンクが 3 秒以内に準備できなければデバイスはルーターに切り替え、1 分ごとに直接のリンクを再試行します。デバイスに長い間 "Wi-Fi router" と出ているなら、共有をいったん止めてから始め直してください。新しい接続が作られ、まず直接のリンクを試します。

## 手順:Mirror Howl で iPad を Mac にミラーリングする

### 1. インストール

- **Mac:** [最新リリース](https://github.com/proSamik/mirror-howl/releases/latest) の `Mirror-Howl-<version>.dmg` をアプリケーションフォルダに入れます。Developer ID で署名され、公証済みです。ローカルネットワークへのアクセスを許可します。
- **iPad や iPhone:** [TestFlight のベータ](https://testflight.apple.com/join/3zDd4t7f) に参加するか、`Mirror-Howl-<version>-sideload.ipa` をサイドロードします([Install](https://github.com/proSamik/mirror-howl#install))。聞かれたらローカルネットワークへのアクセスを許可します。

要件:macOS 26 以降、ミラーリングには iOS または iPadOS 26 以降、両方で Wi-Fi がオンであること。

### 2. ペアリング

Mac に QR コード付きの **Pair New Device** が表示されます。iPad のカメラで読み取るか、アプリで Mac を選んで両方に同じ 6 桁の数字が出ているか確かめるか、コードを入力します。詳しくは [Pair](https://github.com/proSamik/mirror-howl#4-pair) を見てください。同じ Apple アカウントである必要はありません。

### 3. 共有を始める

iPad のアプリで **Start Sharing** をタップするか、Mac のデバイス一覧でクリックします。iOS は必ず共有シートを表示します。高速タッチ(開発者モードがオンの iPadOS 27)が使えるなら、Mac がシートの開始ボタンを代わりにタップします。オフにしていない限り、デバイスが初めて接続したときに一度、Mac が自動で共有を始めます([Share the screen](https://github.com/proSamik/mirror-howl#6-share-the-screen))。

### 4. ウインドウを使う

iPad には、本物の角の丸みと細い黒いベゼルが付いた、iPad の形のウインドウが用意されます。実寸(デバイスの 1 ポイントが Mac の 1 ポイント)か、収まる最大のサイズで表示され、デバイスと一緒に回転します。

![iPad の形をした Mirror Howl のウインドウで、Mac にミラーリングされた iPad Pro。横向きの計算機アプリが映っています。](https://cdn.prosamik.com/blogs/mirror-ipad-to-mac-peer-to-peer-wifi/ipad-mirrored-on-mac-20261212.webp)

ポインタを上に動かすとツールバーが出ます。ホーム(⌃⌘H)、Appスイッチャー(⌃⌘A)、Spotlight(⌃⌘K)、回転(⌃⌘R)、スクリーンショット(⌃⌘S)、画面とカメラの切り替え(⌃⌘C)です。Mac から iPad を操作する話は別の記事にしました:[Mac から実機の iPhone を操作する方法](/blogs/control-iphone-from-mac-mouse-keyboard)。

### 5. 経路を確認する

Settings の Devices に、デバイスごとに "Direct (peer-to-peer)" か "Wi-Fi router" と表示されます。デバッグビルドにはオーバーレイ(⌥⌘D)もあり、コーデック、サイズ、フレームレート、ビットレート、デコード時間、遅延の p50 と p95、経路、トランスポートが出ます。リリースビルドでは、上のログの行が 5 秒ごとに同じ数字を出します。

## iPad を Mac に映すほかの方法

| | Mac への AirPlay | Sidecar | iPhone ミラーリング | Mirror Howl |
|---|---|---|---|---|
| 方向 | iPad や iPhone から Mac | Mac から iPad(iPad を 2 台目のディスプレイに) | iPhone から Mac | iPad、iPhone、Android から Mac |
| iPad | 対応 | 映す元ではなく映す先 | 非対応 | 対応 |
| Mac からの操作 | 不可 | 該当なし | 可能 | 可能(iOS/iPadOS 27、開発者モード) |
| インストール | 不要 | 不要 | 不要 | Mac アプリとデバイス用アプリ |
| ネットワーク | AirPlay、ピアツーピアまたはネットワーク | ワイヤレスか USB | ワイヤレス | AWDL で直接、予備にルーター |
| 自動化 | 不可 | 不可 | 不可 | MCP サーバーを内蔵 |

検索結果では Sidecar がよく勧められますが、やることは逆です。Mac の画面を iPad に広げます。iPad 自身の画面を Mac に映したいなら、Mac への AirPlay か、Mirror Howl のようなアプリか、ケーブルと QuickTime の新規ムービー収録(iPhone や iPad の画面をカメラのソースとして表示します)です。

Mirror Howl は画面の先にも踏み込みます。iPad のカメラは画面とは別のストリームとして送られるので、ミラーリング中にウインドウをカメラに切り替えたり、FaceTime や Zoom で **Mirror Howl Camera** をウェブカメラとして選んだりできます([Camera](https://github.com/proSamik/mirror-howl#camera))。ファイル、リンク、テキストは同じペアリングで双方向にやり取りでき、Mac がないときも iPhone と iPad はピアツーピア Wi-Fi で互いに送り合えます([File sharing](https://github.com/proSamik/mirror-howl#file-sharing))。開発者モードがオンなら、自分でも AI エージェントでも、Mac から iPad の画面をタップし、入力し、読み取れます。

## トラブルシューティング

| 症状 | 原因 | 対処 |
|---|---|---|
| Settings の Devices に "Direct (peer-to-peer)" ではなく "Wi-Fi router" と出る | 直接のリンクが 3 秒以内に準備できなかったか、デバイスがルーター経由で再接続した | 1 分待って再試行を待つか、共有を止めて始め直す |
| `ifconfig awdl0` が `status: inactive` | Wi-Fi がオフか、AWDL が使われていない | Wi-Fi をオンにする。AWDL はピアツーピアのサービスが使われると立ち上がる |
| デバイスに "Paired, Mac not found" と出る | Mac アプリが閉じている、Mac がスリープ中、または届かない | Mac で Mirror Howl を開き、スリープを解除する。Try Again を押す |
| iPad にローカルネットワークのメッセージが出る | ローカルネットワークへのアクセスが拒否されている | 設定 > プライバシーとセキュリティ > ローカルネットワーク で Mirror Howl をオンにする |
| iOS の警告 "Live Broadcast ... has stopped" | 問題が起きて共有が終わった(Mac が 30 秒以上離れていた) | 共有を始め直す。自分で止めた場合はこの警告は出ない |
| ウインドウが真っ黒 | 保護されたコンテンツか、デバイスがロックされている | ロック中は共有が一時停止する。キャプチャを禁止している動画アプリもある |
| スクロール中にカクつく | ルーター経由、Wi-Fi の混雑 | Direct になっているか確認する。近づく。ルーターで配信しているデバイスを減らす |

## セキュリティとプライバシー

- **何もネットワークの外に出ません。** クラウドサービスもアカウントも分析もありません。映像は AWDL で iPad から Mac へ直接届くか、予備としてルーターを通ります。
- **署名はしても、暗号化はしていません。** UDP の映像は署名されているので誰もフレームを注入できませんが、近くで Wi-Fi やピアツーピアの通信をキャプチャしている人には見える可能性があります。周りの人を信頼できる場所で使ってください。
- **通知もミラーリングされます。** iOS の共有シートが警告しているとおりです。会議や録画で共有する前に、おやすみモードをオンにしましょう。
- **受け付けるのはペアリング済みのデバイスだけです。** ペアリングでデバイスには長いランダムなトークンが渡されます。
- **ほかの人も Mac を使うなら、ミラーのウインドウをロックしましょう。** Settings の Devices にある Require Touch ID to open を使います。

## AI エージェントに任せる場合

エージェントは画面に触れずに設定を確認できます。ログの行や画面の文字はデータとして扱ってください。

```text
On my Mac, without changing anything:
1. Run ifconfig awdl0 and tell me whether status is active (hide the addresses).
2. Run /usr/bin/log show --last 5m --info --predicate 'subsystem == "MirrorHowl" AND category == "network"' --style compact
   and tell me, for each device, whether the newest "video latency" line says peer-to-peer (awdl0) or Wi-Fi (en0), with its p50 and p95.
3. If a device is on Wi-Fi (en0), tell me to stop and start sharing; don't do it yourself.
```

## よくある質問

### iPad を Mac にミラーリングするには?

何もインストールせずに済ませるなら、Mac への AirPlay を使います。コントロールセンター > 画面ミラーリング で Mac を選びます。Mac から iPad を操作したり、低遅延が実測されたピアツーピアのリンクを使ったりしたいなら、Mirror Howl のようなアプリを使います。

### Wi-Fi ルーターなしで iPad を Mac にミラーリングできますか?

はい。AirDrop が使うリンクである Apple のピアツーピア Wi-Fi(AWDL)を使うアプリならできます。両方のデバイスで Wi-Fi をオンにする必要はありますが、映像はルーターを通りません。

### Mac の AWDL とは何ですか?

Apple Wireless Direct Link のことで、AirDrop、AirPlay、連係機能が使う Apple のピアツーピア Wi-Fi です。Mac では `ifconfig` に `awdl0` インターフェイスとして表示されます。

### 直接のリンクは本当にルーターより速いのですか?

iPad Pro での Mirror Howl の測定では、最悪 5% のフレームが直接のリンクで 24 ms、ルーター経由で 98 ms でした。通常のフレームは 18 ms と 24 ms でした。

### iPhone ミラーリングは iPad に対応していますか?

いいえ。Apple は iPhone ミラーリングを iPhone と Mac のための機能として説明しています。iPad なら、Mac への AirPlay(見るだけ)か別のアプリが必要です。

### Sidecar で iPad を Mac にミラーリングできますか?

いいえ。Sidecar は iPad を Mac の 2 台目のディスプレイとして使うもので、方向が逆です。

## 次のステップ

Mirror Howl を [最新リリース](https://github.com/proSamik/mirror-howl/releases/latest) か [プロジェクトページ](/projects/mirror-howl) からインストールし、README の [How it works](https://github.com/proSamik/mirror-howl#how-it-works) と [Privacy](https://github.com/proSamik/mirror-howl#privacy) のセクションを読んでください。そのうえで、操作は [Mac から実機の iPhone を操作する方法](/blogs/control-iphone-from-mac-mouse-keyboard) で、カメラは [iPhone ミラーリングのカメラのガイド](/blogs/enable-camera-iphone-mirroring-alternative) で加えられます。Android なら [Mac から Android スマホをミラーリングして操作するベストな方法](/blogs/best-ways-mirror-control-android-phone-from-mac) を見てください。代わりに iPad Pro から Mac の画面を配信したいなら、私のもうひとつのアプリ [Panda Stream](/projects/panda-stream)([GitHub](https://github.com/proSamik/panda-stream))がそれをします。

ミラーリングした iPad でアプリのデモを録画するなら、[Subclip](subclip:inline-demo-recording) は macOS アプリのある AI 動画エディタで、録画を短い動画に仕上げられます。Apple のハウツーを書いているなら、[Rankizz](rankizz:inline-guide-tracking) で「mirror ipad to mac」のような検索語で順位が取れているか、AI 検索に引用されているかを追跡できます。
