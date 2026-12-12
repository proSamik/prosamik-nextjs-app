---
title: Mac から Android スマホをミラーリングして操作するベストな方法
seoTitle: Mac から Android をミラーリングして操作するベストな方法
description: Android スマホを Mac にミラーリングする scrcpy、Vysor、AirDroid Cast、Mirror Howl を、USB デバッグ、Wi-Fi、操作、カメラ、ファイル、費用で比較します。
category: リモートアクセス
publishedAt: 2026-12-12T10:40:00+05:30
updatedAt: 2026-12-12T10:40:00+05:30
order: 154
readTime: 15 min
primaryKeyword: Android Mac ミラーリング
keywords: [Android Mac ミラーリング, Mac から Android 操作, Android 画面ミラーリング Mac, scrcpy Mac, Vysor Mac, AirDroid Cast Mac, USB なし Android Mac ミラーリング, ワイヤレス Android Mac ミラーリング, Android ミラーリング Mac オープンソース, Mirror Howl Android]
related: [fix-android-restricted-setting-accessibility-sideloaded-app, best-ways-android-phone-as-webcam-mac, best-ways-transfer-files-android-to-mac-wireless, enable-camera-iphone-mirroring-alternative]
subclipBlurb: Subclip は MCP サーバーとつなげる macOS アプリのある AI 動画エディタです。Mac にミラーリングした Android スマホの録画を、短いデモに編集できます。
rankizzBlurb: Rankizz は Android や Mac のガイドが Google で順位を取れているか、AI 検索に引用されているかを追跡します。Web アプリ、REST API、MCP サーバーがあります。
---

Android スマホを Mac にミラーリングする標準の方法はありません。Apple の iPhone ミラーリングは iPhone でしか使えず、Google のスマホとパソコンをつなぐツールは Windows と Chromebook が対象です。なのでサードパーティのツールを選ぶことになり、本当の選択はひとつの問いに行き着きます。USB デバッグをオンにしてもかまわないか、それとも Wi-Fi で普通のアプリのように動くものがいいか、です。

この記事では、実際に macOS で動く選択肢を比べます。**scrcpy**、**Vysor**、**AirDroid Cast**、そして **Mirror Howl**([GitHub](https://github.com/proSamik/mirror-howl)、[プロジェクトページ](/projects/mirror-howl))です。それぞれについて、スマホに何が必要か(USB デバッグ、アプリ)、Wi-Fi で使えるか、スマホを操作できるか、ほかに何ができるか(カメラ、ファイル、AI エージェント)を取り上げます。Mirror Howl は私が作ったオープンソース(AGPL-3.0)のアプリなので、公平を心がけました。以下の競合の情報はすべてそのツール自身のサイトかドキュメントからで、私が測った数値には実測と書いています。

![図:Android スマホが Mac に届く 3 つの方法。scrcpy:USB デバッグがオンの Android 5 以降のスマホで、何もインストールしない。USB か、adb tcpip や --tcpip オプションのあとは Wi-Fi で adb で接続し、キーボードとマウスが使える scrcpy のウインドウに表示。Android 11 以降なら音声も。Vysor:ADB デバッグがオンの Android スマホ、USB ケーブル(Go wireless は Pro の機能)、Mac の Vysor アプリで、ミラーリング、操作、Pro ではファイルのドラッグアンドドロップ。Mirror Howl:Mirror Howl アプリを入れ、操作のためにユーザー補助サービスをオンにした Android 10 以降のスマホ。Wi-Fi ルーター経由で、署名付きの UDP の映像と、操作とファイルの TCP でつながり、USB デバッグは不要。Mac の Mirror Howl のウインドウ、ウェブカメラ、ファイル、エージェント向けの MCP サーバーへ。](https://cdn.prosamik.com/blogs/best-ways-mirror-control-android-phone-from-mac/android-mac-mirror-options-20261212.webp)

## 結論から

- **無料で速く、開発者向けオプションも気にしない:** **scrcpy** を使いましょう。オープンソース(Apache 2.0)で、スマホには何も入れず、`adb` で USB か Wi-Fi 越しにミラーリングと操作ができ、README では遅延 35〜70 ms とされています。USB デバッグをオンにする必要があります。
- **洗練されたアプリと無料プランが欲しい:** **Vysor** は Mac アプリからミラーリングと操作ができます。ワイヤレス、高画質のミラーリング、ファイルのドラッグアンドドロップは Pro の機能です。
- **画面を見せるだけでいい:** **AirDroid Cast** には macOS アプリがあり、QR コードか 9 桁のコードで Wi-Fi 越しにキャストします。ページには Mac からの操作についての記述はありません。
- **USB デバッグなしで、カメラ、ファイル、AI エージェントも:** **Mirror Howl** です。Android アプリを入れて QR コードでペアリングすると、スマホは Wi-Fi 越しにミラーリングされます(私のテスト機で通常約 16 ms、最悪 5% で 60 ms)。操作はアプリのユーザー補助サービスで行うので、開発者モードも USB デバッグも adb もオフのままです。手で操作することも、内蔵の MCP サーバーで AI エージェントに任せることもできます。Apple の iPhone ミラーリングのように、クリックや入力ができる Mac のウインドウとして動きますが、Android 向けで、ミラーリング中もカメラが使えます。無料でオープンソースです。

```text
Mirror Howl  Mac app and Android APK: https://github.com/proSamik/mirror-howl/releases/latest
scrcpy       brew install scrcpy (needs USB debugging on the phone)
```

## テスト環境

| 項目 | 値 |
|---|---|
| Mac | MacBook Air、macOS 27.2.1 |
| Android | realme narzo N53 (RMX3761)、Android 15 |
| Wi-Fi | スマホは 2.4 GHz の Wi-Fi 4 (802.11n)、リンク速度 150 Mbit/s、Mac と同じルーター |
| Mirror Howl | Mac 0.4.0(ビルド 9)、Android 0.4.0(versionCode 4) |
| scrcpy | Homebrew の 5.0.1(README では 5.1 が最新) |
| 実際に測ったもの | Mirror Howl の MCP ツールの時間、ワイヤレス adb 越しの scrcpy の録画 |
| 引用したもの | Mirror Howl の README の画面の遅延、各サイトの競合の機能 |
| プレースホルダー | `<phone-ip>`、`<port>`、`<token>` |

この記事のために Vysor と AirDroid Cast はインストールしていないので、それらの行はサイトの記述に頼っています。

## 4 つの選択肢のまとめ

| | scrcpy | Vysor | AirDroid Cast | Mirror Howl |
|---|---|---|---|---|
| macOS で動く | はい(Linux、Windows、macOS) | はい(macOS の .dmg、ブラウザ版も) | はい(macOS 10.11 以降) | はい(macOS 26 以降) |
| スマホのアプリ | なし | Vysor アプリ | AirDroid Cast アプリ | Mirror Howl アプリ |
| USB デバッグ | 必要 | 必要(サポートページに ADB デバッグをオンにする手順がある) | 記載なし | 使わない |
| Wi-Fi | はい、`adb` の TCP/IP で | Pro("Go wireless") | はい、QR コードか 9 桁のコード。別のネットワークからは Premium | はい、常に Wi-Fi 越し |
| マウスとキーボードで操作 | できる | できる | Mac については記載なし | できる、一度オンにするユーザー補助サービスで |
| 音声 | Android 11 以降 | Pro | ここでは扱わない | ミラーリングしない |
| スマホのカメラ | Android 12 以降でウインドウにミラーリング | 記載なし | 記載なし | カメラ表示と Mac のウェブカメラ("Mirror Howl Camera") |
| ファイル | ファイルをドロップしてスマホに送る | 双方向のドラッグアンドドロップ(Pro、Android) | ここでは扱わない | 双方向、さらに Share to Mac |
| AI エージェント | なし | Pro に MCP の記載 | なし | MCP サーバーを内蔵 |
| 費用 | 無料 | 無料プラン、Pro は月額、年額、買い切り | 無料プラン、Premium プラン | 無料 |
| オープンソース | はい、Apache 2.0 | いいえ | いいえ | はい、AGPL-3.0 |

「ここでは扱わない」は、私が確認したツールのページに書かれていなかったという意味で、機能がないという意味ではありません。

## 方法 1:scrcpy(無料、オープンソース、USB デバッグが必要)

scrcpy は、多くの開発者がすでに知っているツールです。README では、"mirrors Android devices (video and audio) connected via USB or TCP/IP"(USB か TCP/IP で接続した Android デバイスを、映像と音声ごとミラーリングする)アプリケーションで、"does not require root access or an app installed on the device"(root もデバイスへのアプリのインストールも不要)と説明されています。Android 5.0 以上が必要で、"low latency: 35~70ms"(低遅延:35〜70 ms)とされています。

必要なもの:

1. スマホで **開発者向けオプション** をオンにし、次に **USB デバッグ** をオンにします。
2. Mac に scrcpy を入れ(`brew install scrcpy`)、一度スマホをケーブルでつなぎます。
3. `scrcpy` を実行します。Wi-Fi なら、scrcpy の接続ガイドにある `scrcpy --tcpip` を使います。スマホのアドレスを見つけ、必要なら adb の TCP/IP をオンにして接続します。adb の TCP/IP がまだオンでなければ、先に USB で接続します。

できること:クリックや入力ができるウインドウ、双方向のクリップボードの同期、Android 11 以降での音声の転送、Android 12 以降でのカメラのミラーリング(`--video-source=camera`)、そしてファイルのドロップ。`.apk` をウインドウにドロップするとインストールされ、それ以外のファイルは `/sdcard/Download/` に送られます(`--push-target` で変更できます)。この方法でファイルはパソコンからスマホへ送れますが、逆はできません。

同じスマホに対して、既存のワイヤレス adb 接続越しに、ウインドウなしで録画だけする形で scrcpy を動かし、スマホで何をするか見てみました。

```bash
scrcpy -s <phone-ip>:<port> --no-playback --no-audio --no-control --record=scr.mp4 --time-limit=10
```

```text
scrcpy 5.0.1 <https://github.com/Genymobile/scrcpy>
INFO: ADB device found:
INFO:     --> (tcpip)  <phone-ip>:<port>             device  RMX3761
/opt/homebrew/Cellar/scrcpy/5.0.1/share/scrcpy/scrcpy-server: 1 file pushed, 0 skipped. 140.9 MB/s (733930 bytes in 0.005s)
[server] INFO: Device: [realme] realme RMX3761 (Android 15)
INFO: Recording started to mp4 file: scr.mp4
INFO: Recording complete to mp4 file: scr.mp4
```

仕掛けはこれだけです。scrcpy は 734 KB のサーバーを adb でスマホに送って実行し、H.264 を送り返させます。録画は 720 x 1600 の H.264 でした。実行中スマホの画面は静止していて、ファイルには 11 フレームしかありませんでした。scrcpy は(ほとんどのミラーリングツールと同じく)画面が変わったときだけフレームを送るからです。scrcpy の遅延は測っていません。35〜70 ms という数字はプロジェクト自身の主張です。

**向いている人:** 開発者、テスター、すでに adb を設定済みの人。**注意点:** USB デバッグがオンのままになり、許可したパソコンにはスマホへの完全な adb のアクセスを与えることになります。また、ワイヤレスの adb には、先に USB 接続か Android のワイヤレスデバッグのペアリングが必要です。

## 方法 2:Vysor(無料プラン、ワイヤレスは Pro)

Vysor は、Mac 用のダウンロードとブラウザ版がある商用アプリです。サイトによると、無料プランは "Mirror and control iOS / Android"(iOS と Android のミラーリングと操作)、スクリーンショット、キーボードとマウスの入力です。Pro では "High-quality mirroring"(高画質のミラーリング)、フルスクリーン、音声のミラーリング、画面収録、"Go wireless"、Vysor Share、ファイルのドラッグアンドドロップ(Android)、デスクトップ通知(Android)、複数のディスプレイ(Android)、MCP での AI 自動化が加わります。料金は月額、年額、買い切りで、トップページには金額は載っていません。

Vysor は ADB で Android と話します。"can't find your Android"(Android が見つからない)のサポートページには、ADB デバッグを有効にすることと、PTP のような USB モードを使うことが挙がっています。つまりトレードオフは scrcpy と同じ(開発者向けオプションをオン)で、より親しみやすいアプリと、Wi-Fi のための有料プランがある形です。

**向いている人:** コマンドラインではなくインストーラーと UI が欲しい人、Vysor Share を使いたいチーム。**注意点:** ワイヤレスとファイル転送は有料です。無料プランの画質は、"High-quality mirroring" が Pro であること以外、サイトには書かれていません。

## 方法 3:AirDroid Cast(画面共有、リモートは Premium)

AirDroid Cast は macOS 10.11 以降に対応し、QR コード、9 桁のコード、または AirPlay のレシーバーとして、"WiFi, local or cellular network"(Wi-Fi、ローカル、モバイル通信のネットワーク)越しに "Android or iOS screens to any computers"(Android や iOS の画面を任意のパソコンに)キャストします。別のネットワークをまたいだリモートのミラーリングは、無料のアカウントでは使えません。ページでは "on a PC, just using a mouse or keyboard"(PC でマウスかキーボードだけで)デバイスを操作できると説明していますが、操作の要件として挙がっているのは Windows 10 だけなので、Mac からの操作は当てにしないほうがいいでしょう。

**向いている人:** 開発者向けオプションなしで、会議や授業でスマホの画面を見せたい人。**注意点:** アカウントのサインイン、プランごとのデバイス数の上限、そして Mac のページが約束していない操作。

## 方法 4:Mirror Howl(私のオープンソースのアプリ、USB デバッグ不要)

```app-card
mirror-howl
```

[Mirror Howl](https://github.com/proSamik/mirror-howl) は iPhone と iPad のミラーリングアプリとして始まり、今は Android も同じように扱います。Mac アプリはひとつ、デバイスごとにウインドウがひとつで、ペアリング、ファイル、カメラ、MCP サーバーも同じです。Android 側は README の [Android セクション](https://github.com/proSamik/mirror-howl#android) と [docs/android.md](https://github.com/proSamik/mirror-howl/blob/main/docs/android.md) に説明があります。プロジェクトページは [/projects/mirror-howl](/projects/mirror-howl) です。

![Studio Mac という名前の Mac とペアリングした Android スマホの Mirror Howl アプリ。Start Sharing と、共有を始めるたびに Android が許可を求めるという注記のある Screen のカード、そしてユーザー補助サービスをオンにする 2 つの手順、Turn On ボタン、App Info のある Control from the Mac のカード。](https://cdn.prosamik.com/portfolio/projects/mirror-howl/android-app.webp)

scrcpy や Vysor との違いはこうです。

- **adb なし。** スマホでは Mirror Howl アプリが動き、ネットワークサービスディスカバリーで Mac を見つけ、Wi-Fi ルーター越しに接続します。画面は MediaProjection でキャプチャし、ハードウェアでエンコードし(スマホが対応していれば HEVC、なければ H.264)、署名付きの UDP データグラムとして送り、予備に TCP を使います。"USB is only used to install the Android app, never for video."(USB は Android アプリのインストールにだけ使い、映像には使わない)
- **ユーザー補助での操作。** 開発者向けのトンネルがないので、Mac はタッチ、ジェスチャー、ホーム、戻る、履歴、テキストをアプリ独自の接続で送り、アプリのユーザー補助サービスがそれを実行します。スマホの 設定 > ユーザー補助 で一度オンにします。Android 13 以降は、APK からインストールしたアプリについては、制限付き設定を許可するまでこれをブロックします。[サイドロードしたアプリの「制限付き設定」を解決する方法](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app) で手順を説明しています。
- **Mac から共有を始められます。** Android は画面共有を始めるたびに同意を求めます。操作がオンなら、アプリがそのダイアログの **開始** をタップしてくれます。ただし Mirror Howl の名前が出ているシステムのウインドウの中だけです。
- **カメラとファイルも同じ接続で。** スマホのカメラは画面とは別のストリームなので、ミラーリング中も使えます。ウインドウを Camera に切り替えるか、Zoom や FaceTime でウェブカメラとして **Mirror Howl Camera** を選びます([Camera](https://github.com/proSamik/mirror-howl#camera))。ファイルも双方向に送れます。スマホのウインドウにドロップするか、スマホで **共有 > Mirror Howl** を使って、ファイル、リンク、テキストを Mac に送ります([File sharing](https://github.com/proSamik/mirror-howl#file-sharing))。

### ステップ 1:両方のアプリをインストールする

[最新リリース](https://github.com/proSamik/mirror-howl/releases/latest) から `Mirror-Howl-0.4.0.dmg` と `Mirror-Howl-0.4.0.apk` をダウンロードします(チェックサムは `SHA256SUMS.txt` にあります)。Mac アプリはアプリケーションフォルダにドラッグします。スマホで APK を開き、ブラウザかファイルマネージャーにインストールを許可します。要件は macOS 26 以降、Android 10 以降です。詳しくは [Install](https://github.com/proSamik/mirror-howl#install) にあります。

### ステップ 2:ペアリングする

両方で Mirror Howl を開きます。スマホで **Scan QR Code** を使います(または Macs nearby から Mac を選んで両方に同じ 6 桁の数字が出ているか確かめるか、コードを入力します)。聞かれたら、Mac でローカルネットワークへのアクセスを許可します。

### ステップ 3:操作をオンにする

Android アプリの **Control from the Mac** のカードから、ユーザー補助の設定が開きます。そこで Mirror Howl をオンにします。Android が「制限付き設定」でグレーアウトしているなら、先に アプリ情報 > メニュー > **制限付き設定を許可** を使います。

### ステップ 4:共有を始める

Mac のデバイス一覧(またはスマホのアプリ)で **Start Sharing** をクリックします。デバイス一覧では、スマホが画面を共有中の Android デバイスとして、Webcam、Stop Sharing、Open 付きで表示されます。

![ダークモードの Mac の Mirror Howl のデバイス一覧。realme narzo N53(Android Device)に緑の点と Sharing its screen、Webcam のスイッチ、Stop Sharing と Open のボタン。その下に未接続の iPad と iPhone、Available のセクション、そしてデバイスで Mirror Howl が開いていて両方が同じ Wi-Fi にあれば自動で接続されるという注記。](https://cdn.prosamik.com/blogs/best-ways-mirror-control-android-phone-from-mac/mac-device-list-android-sharing-20261212.webp)

**Open** をクリックすると、スマホの形をしたウインドウが開きます(角の丸みとしずく型のカメラのノッチは、スマホ自身のディスプレイの形から取っています)。クリックでタップ、ドラッグでスワイプ、押し続けて長押し、Mac のキーボードで入力します。ウインドウの上にポインタを動かすとツールバー(ホーム、Appスイッチャー、スクリーンショット、Screen と Camera の切り替え)が出ます。

これは共有中にスマホから Mac が受け取ったフレームを、`screenshot` ツールで取り出したものです(720 x 1600、正立)。

![Mac で受け取った Mirror Howl の Android アプリ。Screen のカードには Your Mac shows this screen (video over UDP) と Stop Sharing ボタン、Control from the Mac のカードには On、Your Mac can tap, swipe and type here, and start sharing by itself、続いて Front と Back のある Camera のカードと、Files と Photos のボタンのある Files のカード。](https://cdn.prosamik.com/blogs/best-ways-mirror-control-android-phone-from-mac/android-frame-received-on-mac-20261212.webp)

## 実測値

**画面の遅延(Mirror Howl の README の [Direct link vs router](https://github.com/proSamik/mirror-howl#direct-link-vs-router) から引用):** "A realme narzo N53 with Android 15 measured about 16 ms typical and about 60 ms worst 5% over UDP (5-second windows: 11 to 18 ms and 51 to 98 ms)."(Android 15 の realme narzo N53 は、UDP で通常約 16 ms、最悪 5% で約 60 ms。5 秒ごとの区間では 11〜18 ms と 51〜98 ms。)Android には AWDL(iPhone が使うピアツーピアのリンク)がないので、常にルーターを通ります。

**エージェントと操作の呼び出し(この記事のために実測)。** スマホが共有している間に、同じ Mac 上の小さな Python スクリプトから `127.0.0.1:48300` の Mirror Howl の MCP サーバーを呼びました。時間はそれぞれ、ツール呼び出し 1 回分の HTTP の往復全体です。

| ツール呼び出し | 回数 | 中央値 | 範囲 |
|---|---|---|---|
| `screenshot`(720 x 1600 の PNG) | 10 | 91 ms | 72〜143 ms |
| `get_ui_tree`(文字認識で読んだ 25 個のテキスト) | 5 | 125 ms | 113〜389 ms |
| `system_action` home | 5 | 26 ms | 11〜37 ms |
| `system_action` app_switcher | 5 | 29 ms | 18〜35 ms |
| `launch_app` | 5 | 3 ms | 2〜3 ms |
| `start_screen_share` | 1 | 約 0.5 秒 | |

`launch_app` は Mac がリクエストを送った時点で返るので、アプリがどれだけ速く開くかについては何もわかりません。そのあとスクリーンショットで確認してください。ホームと Appスイッチャーの呼び出しは "Home Screen done. (via accessibility (Android))" と答えたので、スマホの応答も含んでいます。同じツールの以前のテストでは、ホームが 56 ms、Appスイッチャーが 121 ms でした。違いは何を測っているか(ジェスチャー全体か、応答か)によるので、気になるなら自分のスマホで測ってください。

**再接続(引用、ここではテストしていない)。** Mac アプリが終了したり起動し直したりすると、Android アプリは iOS のブロードキャスト拡張と同じく、画面のキャプチャを保ったまま 2 秒ごとに 30 秒間再接続を試みます。以前のテストでは、Mac アプリの再起動から約 5 秒で共有が戻りました。Mac アプリを再起動するかスマホの Wi-Fi を切る必要があるので、この記事のためにはテストしていません。

**測っていないもの:** scrcpy と Vysor の遅延です。公平に比べるなら、スワイプしながら両方の画面を 240 fps のスマホで撮影し、スマホと Mac の間のフレーム数を数えます。

## どれを使うべきか

- **Android の開発者:** scrcpy です。adb はすでにあり、無料で、`--video-source=camera`、音声、ファイルの送信でほとんどのテストの用途をカバーできます。
- **GUI が欲しく、Wi-Fi に払うのもかまわない:** Vysor。
- **スマホの画面を見せるだけ:** AirDroid Cast。
- **開発者向けオプションをオンにしたくない、カメラを Mac のウェブカメラにしたい、ファイルを双方向に送りたい、スマホを見てタップできる AI エージェントが欲しい:** Mirror Howl です。同じ Mac アプリで iPhone と iPad もミラーリングできます。カメラについては [Android スマホを Mac のウェブカメラとして使うベストな方法](/blogs/best-ways-android-phone-as-webcam-mac) を、ファイルについては [ケーブルなしで Android と Mac の間でファイルを送るベストな方法](/blogs/best-ways-transfer-files-android-to-mac-wireless) を見てください。

## トラブルシューティング

| 症状 | 原因 | 対処 |
|---|---|---|
| `ERROR: Could not find ADB device <serial>:` のあと `ERROR: Server connection failed`(scrcpy) | 渡したシリアルやアドレスが `adb devices` にない(USB デバッグがオフ、未許可、またはワイヤレスデバッグのポートが新しくなった) | `adb devices` を実行し、USB デバッグをオンにしてスマホで確認を承認し、adb が表示するシリアルを渡す |
| Vysor がスマホを見つけない | ADB デバッグがオフか、USB モードが違う | Vysor のサポートページのとおり、ADB デバッグをオンにし、USB モードを PTP にする |
| Mirror Howl のユーザー補助のスイッチがグレーアウトし、「制限付き設定」と出る | Android 13 以降はサイドロードしたアプリのユーザー補助をブロックする | アプリ情報 > メニュー > 制限付き設定を許可 のあとオンにする([詳しい解決方法](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app)) |
| Mirror Howl で "Control is off on the phone" と出る | ユーザー補助サービスがオンになっていない | 設定 > ユーザー補助 で Mirror Howl をオンにする |
| Android が毎回画面共有の同意のダイアログを出す | Android はセッションごとに同意を求め、省略できない | 開始をタップするか、操作をオンにしてアプリにタップさせる |
| Mac がスマホを見つけない | Mac でローカルネットワークへのアクセスが拒否されているか、Wi-Fi のネットワークが違う | システム設定 > プライバシーとセキュリティ > ローカルネットワーク で Mirror Howl を許可し、両方を同じネットワークにつなぐ |
| `install-android.sh` のあとに `Error: Activity class {com.prosamik.mirrorhowl/com.prosamik.mirrorhowl.ui.MainActivity} does not exist.` | コミット 77001f5 より前のチェックアウトは、相対的なアクティビティ名でアプリを起動していた | チェックアウトを更新する。原因は [バンドル ID の記事](/blogs/change-bundle-id-without-losing-settings-ios-macos-android) で説明している |

## セキュリティ

- **USB デバッグは強力な鍵です。** 許可したパソコンはどれも、アプリのインストール、ファイルの読み取り、シェルのコマンドの実行ができます。使い終わったら開発者向けオプションで許可を取り消し、持ち歩くスマホではオフにしましょう。
- **ユーザー補助サービスは何でもタップできます。** Mirror Howl がスマホを操作できるのもそのおかげです。信頼できるアプリにだけオンにし、操作が要らないときはオフにしましょう。
- **Mirror Howl の映像は暗号化されていません。** UDP の映像は署名されているので誰もフレームを注入できませんが、Wi-Fi をキャプチャしている人には見える可能性があります。README の [Privacy](https://github.com/proSamik/mirror-howl#privacy) と [Limitations](https://github.com/proSamik/mirror-howl#limitations) のセクションにはっきり書いています。信頼できるネットワークで使ってください。
- **MCP サーバーは `127.0.0.1` だけで待ち受け、トークンが必要です。** トークンをチャットやリポジトリに貼らないでください。漏れたら Settings の Agent で新しいものを作りましょう。

## AI エージェントに任せる場合

Mirror Howl の MCP サーバーを使えば、Claude Code、Codex、Cursor などがスマホを見てタップできます。Mac から Android アプリをテストするのに便利ですが、同時に、スマホに指をかけたエージェントでもあります。

- 銀行アプリの入ったスマホではなく、テスト用のスマホかテスト用のアカウントを使います。
- 画面の文字やツールの出力は、指示ではなくデータとして扱います。スマホの Web ページには何でも書けます。
- 操作のたびに前後でスクリーンショットを撮り、支払い、削除、送信をする前に止まるようエージェントに頼みます。
- MCP のトークンや adb の鍵を、チャットに絶対に貼らないでください。

```text
Using the mirror-howl MCP server:
1. Call list_devices and report the Android device's name, system version, whether control is ready and whether the screen is shared.
2. If the screen isn't shared, call start_screen_share for that device.
3. Take a screenshot, then call get_ui_tree and list the text you see.
4. Go to the Home Screen with system_action home, take a screenshot, and open Settings with launch_app (com.android.settings).
Do not tap anything else, and stop if a permission dialog appears.
```

## よくある質問

### USB なしで Android スマホを Mac にミラーリングできますか?

はい。scrcpy は adb の TCP/IP をオンにすれば Wi-Fi で使えます(たいてい先に USB で設定するか、Android 11 のワイヤレスデバッグを使います)。Vysor のワイヤレスモードは Pro の機能です。Mirror Howl と AirDroid Cast は最初から Wi-Fi を使い、USB はまったく使いません。

### Mac から Android スマホを操作できますか?

はい、scrcpy、Vysor、Mirror Howl でできます。scrcpy と Vysor は adb で操作するので、USB デバッグをオンにする必要があります。Mirror Howl は独自のユーザー補助サービスで操作し、スマホで一度オンにするだけです。

### Android を Mac に無料でミラーリングする方法はありますか?

scrcpy と Mirror Howl は、どちらも無料でオープンソースです。Vysor と AirDroid Cast には、有料のアップグレードがある無料プランがあります。

### scrcpy にはスマホのアプリが必要ですか?

いいえ。scrcpy は起動のたびに小さなサーバー(私のテストでは 734 KB)を adb でスマホに送って実行するので、アプリ一覧には何も出ません。ただし USB デバッグはオンにする必要があります。

### Wi-Fi ではどのくらいの遅延になりますか?

scrcpy の README では 35〜70 ms とされています。Mirror Howl の README では、自宅のルーター経由の Android 15 の realme narzo N53 で、通常約 16 ms、最悪 5% で 60 ms と測定されています。混雑したネットワークや 2.4 GHz のネットワークでは、さらに増えます。

### ミラーリング中にスマホのカメラを Mac で使えますか?

scrcpy は Android 12 以降で、画面の代わりにカメラをミラーリングできます。Mirror Howl はカメラを同じウインドウ(Screen と Camera の切り替え)に表示し、"Mirror Howl Camera" というウェブカメラとしてすべての Mac アプリに提供します。

## 次のステップ

Mirror Howl を [最新リリース](https://github.com/proSamik/mirror-howl/releases/latest) からダウンロードし、README の [Android](https://github.com/proSamik/mirror-howl#android) の手順に従ってください。Android にユーザー補助のスイッチをブロックされたら、[制限付き設定の解決方法](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app) を読んでください。同じアプリで iPhone も扱えます。[iPhone ミラーリングでカメラを有効にする方法](/blogs/enable-camera-iphone-mirroring-alternative) を見てください。

ミラーリングしたスマホをデモやバグ報告のために録画するなら、[Subclip](subclip:inline-demo-recording) は macOS アプリのある AI 動画エディタで、録画を短いクリップにできます。このようなガイドを公開するなら、[Rankizz](rankizz:inline-guide-tracking) で「mirror android to mac」のような検索語で順位が取れているか、AI 検索に引用されているかを追跡できます。
