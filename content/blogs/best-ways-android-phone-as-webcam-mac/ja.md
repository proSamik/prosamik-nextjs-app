---
title: Android スマホを Mac のウェブカメラとして使うベストな方法
seoTitle: Android スマホを Mac のウェブカメラとして使うベストな方法
description: Android スマホを Mac のウェブカメラにする Mirror Howl、Camo、Iriun、DroidCam、scrcpy を、Mac への対応、Wi-Fi か USB か、解像度、費用で比較します。
category: リモートアクセス
publishedAt: 2026-12-12T10:41:00+05:30
updatedAt: 2026-12-12T10:41:00+05:30
order: 155
readTime: 13 min
primaryKeyword: Android ウェブカメラ Mac
keywords: [Android ウェブカメラ Mac, Android を Mac のウェブカメラに, MacBook Android ウェブカメラ, Camo Android Mac, Iriun Webcam Mac, DroidCam Mac, scrcpy カメラ Mac, Android カメラ Zoom Mac, ワイヤレス ウェブカメラ Android Mac, Mirror Howl Camera]
related: [best-ways-mirror-control-android-phone-from-mac, enable-camera-iphone-mirroring-alternative, best-ways-transfer-files-android-to-mac-wireless, fix-android-restricted-setting-accessibility-sideloaded-app]
subclipBlurb: Subclip は MCP サーバーとつなげる macOS アプリのある AI 動画エディタです。Android スマホのウェブカメラで録った通話やデモを、完成したクリップに編集できます。
rankizzBlurb: Rankizz はウェブカメラや Mac の設定のガイドが Google で順位を取れているか、AI 検索に引用されているかを追跡します。Web アプリ、REST API、MCP サーバーがあります。
---

macOS には、Android スマホをウェブカメラとして使う標準の方法がありません。連係カメラは iPhone でしか使えません。FaceTime、Zoom、Google Meet、OBS で Android スマホを使うには、スマホにアプリを入れ、Mac にはスマホの映像を Mac が選べるカメラに変える相棒のアプリを入れます。

今 Mac に対応している選択肢は、**Camo**、**Iriun**、**DroidCam**(Mac では OBS のプラグイン経由)、**scrcpy**(ウインドウにカメラを表示するもので、ウェブカメラではない)、そして **Mirror Howl**([GitHub](https://github.com/proSamik/mirror-howl)、[プロジェクトページ](/projects/mirror-howl))です。この記事では、Mac にとって大事な点で比べます。本物のシステムのカメラになるか、Wi-Fi か USB か、解像度、おまけの機能、費用です。Mirror Howl は私が作ったオープンソース(AGPL-3.0)のアプリです。ほかのツールの情報はそれぞれの公式サイトからで、Mirror Howl の数値はこの記事のために実機のスマホで測りました。

![図:Android のカメラが Mac のウェブカメラになるまで。Android スマホがカメラのアプリ(Mirror Howl、DroidCam、Camo、Iriun)を動かし、映像を Wi-Fi(一部は USB)で Mac のアプリに送り、Mac のアプリがデコードして仮想カメラ(カメラ拡張か OBS のソース)に渡し、FaceTime、Zoom、Google Meet、OBS がそれを選べます。その下に realme narzo N53 で測った Mirror Howl の数値:前面か背面のレンズで 720p の H.264、30 フレーム毎秒、start_camera から 405〜528 ミリ秒でカメラがオン、最後のアプリが使うのをやめてから 10 秒でオフ。](https://cdn.prosamik.com/blogs/best-ways-android-phone-as-webcam-mac/android-webcam-path-20261212.webp)

## 結論から

- **いちばん洗練されていて、対応アプリも広い:** **Camo**。Camo Camera は Android 9 以降、Camo Studio は macOS 12.3 以降で動き、USB でもワイヤレスでも使えます。無料版と Pro へのアップグレードがあります。
- **シンプルで、無料で始められる:** **Iriun Webcam**。macOS 12.3 以降の Mac アプリと、Google Play のスマホアプリです。
- **OBS で配信している:** **DroidCam**。サイトには Windows と Linux のクライアントが挙がっていて、Mac では DroidCam の OBS プラグインを使うので、カメラはすべてのアプリではなく OBS の中で使うことになります。
- **スマホのミラーリングや操作もしたい、またはオープンソースがいい:** **Mirror Howl**。スマホのカメラが Mac のウインドウで画面の隣に表示され、"Mirror Howl Camera" がすべての Mac アプリに出てきます。スマホは手でも、AI エージェント(内蔵の MCP サーバー)でも操作でき、開発者モードも USB デバッグもいりません。無料で、アカウント不要、ローカルネットワークのみです。
- **ウェブカメラとして使うのではなく、カメラの映像を見たいだけ:** `scrcpy --video-source=camera`(Android 12 以降)でウインドウに表示できます。

## テスト環境

| 項目 | 値 |
|---|---|
| Mac | MacBook Air、macOS 27.2.1 |
| Android | realme narzo N53 (RMX3761)、Android 15、前面と背面のカメラ |
| Wi-Fi | スマホは 2.4 GHz の Wi-Fi 4 (802.11n)、リンク速度 150 Mbit/s |
| Mirror Howl | カメラ拡張を有効にした Mac 0.4.0(ビルド 9)、Android 0.4.0(versionCode 4) |
| 実際に測ったもの | Mirror Howl の MCP サーバーを通したカメラの起動時間と機能 |
| やっていないこと | この記事のためにカメラの映像を見たり保存したりはしていない。カメラは部屋のほうを向いていた |
| プレースホルダー | `<team-id>` |

この記事のために Camo、Iriun、DroidCam はインストールしていません。それらの行はそれぞれのサイトの情報です。

## 比較表

| | Mirror Howl | Camo | Iriun | DroidCam | scrcpy |
|---|---|---|---|---|---|
| Mac の要件 | macOS 26 以降 | macOS 12.3 以降 | macOS 12.3 以降 | DroidCam の OBS プラグインを入れた OBS | macOS(ビルドできるもの) |
| Android の要件 | Android 10 以降 | Android 9.0 以降 | サイトに記載なし | トップページに記載なし | カメラは Android 12 以降 |
| すべての Mac アプリでカメラとして表示 | はい、"Mirror Howl Camera" | はい、Camo Studio 経由 | はい、"Webcam for Mac" アプリ | Mac では OBS の中だけ | いいえ、ウインドウのみ |
| 接続 | Wi-Fi | USB かワイヤレス | ワイヤレス | Wi-Fi か USB | adb で USB か Wi-Fi |
| 解像度 | スマホからは 720p、ウェブカメラの出力は 720p か 1080p | ページに記載なし | ページに記載なし | "Up to 1080p video as a webcam and up to 4K video with OBS integration" | カメラが対応するもの |
| スマホのミラーリングと操作も | できる | できない | できない | できない | できる(画面モード) |
| 無料 | はい、すべて | 無料版、Pro へのアップグレード | 無料でダウンロード | "Free unlimited usage at standard definition" | はい |
| オープンソース | はい、AGPL-3.0 | いいえ | いいえ | いいえ | はい、Apache 2.0 |

「記載なし」は、私が確認したページに書かれていなかったという意味です。有料プランとその価格は変わるので、購入前に各サイトを確認してください。

## 方法 1:Camo

Camo(Reincubate 製、今は camo.com)は、商用のアプリの中でいちばん充実しています。FAQ には "Camo Camera runs on iOS 15.6+ and Android 9.0+"(Camo Camera は iOS 15.6 以降と Android 9.0 以降で動く)、"Camo Studio runs on macOS 12.3+ and Windows 10+"(Camo Studio は macOS 12.3 以降と Windows 10 以降で動く)とあり、サイトでは "plug in or go wireless with your iOS or Android device"(iOS や Android のデバイスをつなぐか、ワイヤレスで)と言っています。バナーには、Android 版の Camo Studio が "now in open beta, free on Google Play"(オープンベータ中で、Google Play で無料)とあります。無料版と **Upgrade to Pro** があり、どの機能が Pro 専用かはページに書かれていません。

**向いている人:** 洗練された映像と簡単な設定が欲しいビデオ通話。**注意点:** 一部の機能にはアカウントと Pro へのアップグレードが必要です。今の機能の分け方はサイトで確認してください。

## 方法 2:Iriun Webcam

Iriun Webcam は Mac アプリ("MacOS 12.3 or later required"、macOS 12.3 以降が必要)と Google Play のスマホアプリで、スマホを "a wireless webcam"(ワイヤレスのウェブカメラ)にするものだと説明しています。トップページには、Android のバージョン、解像度の上限、有料版で何が増えるかは書かれていません。

**向いている人:** Mac で手早く無料で始めたい人。**注意点:** サイトに明記されていない制限があります。頼る前に、自分の通話アプリで試してください。

## 方法 3:DroidCam(Mac では OBS 経由)

DroidCam のトップページには Windows と Linux のクライアントが挙がっていて、"works over local WiFi & USB"(ローカルの Wi-Fi と USB で動く)、"free unlimited usage at standard definition"(標準画質なら無料で無制限に使える)、"up to 1080p video as a webcam and up to 4K video with OBS integration"(ウェブカメラとして最大 1080p、OBS 連携で最大 4K)とあります。Mac では DroidCam の OBS プラグインを使います。スマホが OBS のソースになり、Zoom や Meet で使いたいなら OBS 自身の仮想カメラを使います。

**向いている人:** すでに OBS を使い込んでいる配信者。**注意点:** Mac では OBS を通すワークフローで、それだけですべてのアプリのカメラになるわけではありません。

## 方法 4:scrcpy(ウインドウにカメラ)

scrcpy のカメラモードには Android 12 以降が必要です。`scrcpy --video-source=camera` で、音声はデフォルトでマイクに切り替わります。ドキュメントではウェブカメラとしての使い方を "combined with the V4L2 feature on Linux"(Linux の V4L2 の機能と組み合わせて)と説明しているので、Mac で得られるのはシステムのカメラではなくウインドウです。スマホのカメラに何が映っているか(書類、ホワイトボード、作業台の機器)を見たいだけなら、それで十分で、無料です。scrcpy のほかの機能と同じく、USB デバッグが必要です。

## 方法 5:Mirror Howl(私のオープンソースのアプリ)

```app-card
mirror-howl
```

[Mirror Howl](https://github.com/proSamik/mirror-howl) は、Mac から Android スマホ(または iPhone や iPad)をミラーリングして操作し、デバイスのカメラを独立したチャンネルとして送ります。Mac アプリには Core Media IO のカメラ拡張 **Mirror Howl Camera** が入っていて、すべての Mac アプリから普通のカメラとして見えます。カメラと画面は別のストリームなので、スマホの画面を共有しながらウェブカメラとしても使え、ミラーリングした画面を自分でクリックや入力で操作することも、MCP サーバーを通して AI エージェントに操作させること(タップ、入力、画面の文字の読み取り)もできます。さらに、スマホと Mac の間でファイルを双方向に送れ、リンクやテキストも送れます([File sharing](https://github.com/proSamik/mirror-howl#file-sharing))。プロジェクトページは [/projects/mirror-howl](/projects/mirror-howl) です。

![Mac の Mirror Howl のデバイス一覧。画面を共有中のペアリング済みの iPhone、接続中の iPad、2 台の realme narzo N53(Android)で、1 台は未接続、もう 1 台は画面を共有して表示中。それぞれに Webcam のスイッチ、Start または Stop Sharing、Open があり、上部に Pair New Device と設定の歯車があります。](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-device-list.webp)

始める前に、机の上のスマホのカメラに何が映るかを見ておきます。realme 自身のカメラアプリで、配信先の MacBook に向けて撮ったものです。

![MacBook Air に向けた、写真モードの realme narzo N53 自身のカメラアプリ。12 月 12 日土曜日の日付ウィジェットと Dock のある Mac のデスクトップ、その下にキーボードとトラックパッド、上部に HDR のバッジ、下部に夜景、ビデオ、写真、ポートレート、50M のモード。](https://cdn.prosamik.com/blogs/best-ways-android-phone-as-webcam-mac/realme-camera-app-pointed-at-mac-20261212.webp)

### ステップ 1:インストールしてペアリングする

[最新リリース](https://github.com/proSamik/mirror-howl/releases/latest) から、Mac には `Mirror-Howl-0.4.0.dmg` を(**アプリケーション** フォルダに置いたままにします。macOS はそこからしかカメラ拡張をインストールしません)、スマホには `Mirror-Howl-0.4.0.apk` を入れます。QR コードでペアリングします。設定の全体は [Mac から Android スマホをミラーリングして操作するベストな方法](/blogs/best-ways-mirror-control-android-phone-from-mac) と README の [Install](https://github.com/proSamik/mirror-howl#install) にあります。

### ステップ 2:カメラ拡張を一度インストールする

Mac の Mirror Howl で **Settings > Mac Camera > Install Camera Extension** を選び、**システム設定 > 一般 > ログイン項目と機能拡張** の Camera Extensions(カメラ機能拡張)で承認します。macOS が読み込んだか確認します。

```bash
systemextensionsctl list | grep -i "mirror howl camera" | head -1
```

```text
*	*	<team-id>	com.prosamik.mirrorhowl.mac.camera (0.4.0/9)	Mirror Howl Camera	[activated enabled]
```

`[activated enabled]` なら OK です。カメラの一覧にも出てくるはずです。

```bash
system_profiler SPCameraDataType | grep -A1 "Mirror Howl"
```

```text
    Mirror Howl Camera:
      Model ID: Mirror Howl
```

### ステップ 3:スマホにカメラの使用を許可する

初回は、Mirror Howl に写真と動画の撮影を許可するか Android が尋ねます。**アプリの使用時のみ**(または今回のみ)を選びます。スマホでは、アプリの **Camera** のカードにスイッチと **Front**、**Back** があります。

![ダークモードの Mirror Howl の Android アプリの Camera のカード。オフのスイッチ付きの Camera というタイトル、Use this phone as your Mac's webcam(このスマホを Mac のウェブカメラとして使う)という文、Front と Back のボタン(Front が選択中)。](https://cdn.prosamik.com/blogs/best-ways-android-phone-as-webcam-mac/mirror-howl-android-camera-card-20261212.webp)

### ステップ 4:スマホをウェブカメラとして選ぶ

Mac のデバイス一覧には、デバイスごとに **Webcam** のスイッチがあり、どのスマホが Mirror Howl Camera に映像を送るかを選びます。

![Mac の Mirror Howl のデバイス一覧の realme narzo N53 の行。Android Device、Sharing its screen、Webcam のスイッチ、Stop Sharing と Open。](https://cdn.prosamik.com/blogs/best-ways-android-phone-as-webcam-mac/mac-device-list-webcam-switch-20261212.webp)

あとは FaceTime、Zoom、Meet、OBS、ブラウザで **Mirror Howl Camera** を選びます。アプリが使い始めるとスマホのカメラがオンになり、最後のアプリが使うのをやめてから 10 秒でオフになります。映像がないときは "Turn on the camera in Mirror Howl"(Mirror Howl でカメラをオンにしてください)と表示します。ビデオアプリは自分のプレビューを反転するので、ウェブカメラの映像は反転しません。README の [Use the device as a Mac camera](https://github.com/proSamik/mirror-howl#7-use-the-device-as-a-mac-camera-optional) で説明しています。

### ステップ 5:Mac からレンズを選ぶ

デバイスのウインドウで **Screen** を **Camera** に切り替える(⌃⌘C)と、スマホの画面の隣にカメラが見え、**Camera Settings** でスマホが対応している項目を開けます。Android ではアプリがフォアグラウンドサービスを持つので、アプリがバックグラウンドでもカメラは送られ続けます。アプリがバックグラウンドのときに Mac がカメラをオンにすると、開始のために一瞬見えない画面を開きます。これには操作がオンになっている必要があります。

## realme narzo N53 にできること(実測)

Mirror Howl の `get_camera_capabilities` ツールは、スマホのカメラに何ができるかを尋ねます。realme では次のように返りました(一部省略)。

```json
{
  "lens": "front",
  "lenses": ["front", "backWide"],
  "resolution": "720p",
  "resolutions": ["720p"],
  "frameRate": 30,
  "frameRates": [30],
  "minZoom": 1,
  "maxZoom": 1,
  "hdrSupported": false,
  "manualExposureSupported": false,
  "manualFocusSupported": false,
  "torchSupported": false,
  "cinematicSupported": false,
  "centerStageSupported": false
}
```

つまりこの低価格のスマホでは、前面か背面、720p で 30 フレーム毎秒、フォーカスと露出は自動で、ズームの範囲は報告されません。iPhone や iPad ははるかに多くを報告します(超広角、望遠、手動の ISO とシャッター、シネマティックのぼかし、センターフレーム)。設定のパネルは、使っているカメラが対応しているものだけを表示します。[docs/android.md](https://github.com/proSamik/mirror-howl/blob/main/docs/android.md) によると、Android 側は 720p の H.264 を 30 fps、4 Mbps(2〜6)で正立で送り、このスマホでは縦向きで 720 x 960(4:3 のセンサー)と測定されています。

**カメラの起動時間。** `start_camera` を呼び、`cameraStreaming` が true になるまで `list_devices` をポーリングしました。これを 3 回、間に `stop_camera` と 3 秒の休止をはさんで行いました。フレームは一度も要求せず、見てもいません。

| 回 | `start_camera` の呼び出しが返るまで | Mac でストリーミングが始まるまで |
|---|---|---|
| 1 | 186 ms | 528 ms |
| 2 | 69 ms | 405 ms |
| 3 | 83 ms | 413 ms |

`stop_camera` は 35〜65 ms で返りました。1 回目がいちばん遅いのは、カメラがまだ温まっていなかったからです。これは Mac がカメラのストリームを受け取るまでの時間で、Zoom が表示するまでの時間ではありません。Zoom は独自の起動時間を足します。

**測っていないもの:** 通話アプリから見たフレームレートと、カメラの画面から画面までの遅延です。どちらもカメラの映像が必要だからです。何も保存せずにフレームレートを測るなら、ウェブカメラを ffmpeg の null の出力に読み込みます(先にレンズを覆ってください。初回の実行では、ターミナルへのカメラのアクセスを求められます)。

```bash
ffmpeg -hide_banner -f avfoundation -framerate 30 -i "Mirror Howl Camera" -t 10 -f null -
```

## トラブルシューティング

| 症状 | 原因 | 対処 |
|---|---|---|
| ビデオアプリに "Mirror Howl Camera" がない | 拡張がインストールされていないか、承認されていない | Settings > Mac Camera > Install Camera Extension を選び、システム設定 > 一般 > ログイン項目と機能拡張 の Camera Extensions(カメラ機能拡張)で承認する |
| `systemextensionsctl` に古いビルドが `[terminated waiting to uninstall on reboot]` として並ぶ | 以前のバージョンが置き換えられた(この Mac では 11 個並んだ) | Mac を再起動する。有効なのは `[activated enabled]` の行 |
| 0.3 からアップデートしたら "Mirror Howl Camera" が 2 つある | 古いアプリの拡張(`app.subclip.mirrorhowl.mac.camera`)がまだ入っている | 古いバージョンを一度開いて Settings > Mac Camera で Uninstall し、新しいアプリからインストールする |
| ビデオアプリに "Turn on the camera in Mirror Howl" と出る | まだスマホから映像が来ていない | スマホで Mirror Howl を開き、カメラの権限に答え、そのスマホの Webcam のスイッチがオンか確認する |
| Android に "Allow Mirror Howl to take pictures and record video?"(写真と動画の撮影を許可しますか?)と出る | 初めてのカメラの使用 | 「アプリの使用時のみ」か「今回のみ」を選ぶ |
| アプリがバックグラウンドだとカメラが始まらない | Android は見えている画面からしかアプリにカメラを開始させない | 操作をオンにする(アプリが一瞬見えない画面を開く)か、アプリを前面に出す |

## プライバシー

- **机の上のスマホのカメラには部屋が映ります。** Mirror Howl では、自分か、自分が頼んだエージェントか、Mirror Howl Camera を使うアプリが求めたときだけオンになり、最後のアプリが使うのをやめてから 10 秒でオフになります。Settings > Mac Camera の "In use by an app" を確認しましょう。
- **ローカルネットワークだけです。** Mirror Howl にはクラウドサービスも、アカウントも、分析もありません。映像はネットワーク上で暗号化されていない(注入を防ぐ署名はある)ので、信頼できるネットワークで使ってください。[Privacy](https://github.com/proSamik/mirror-howl#privacy) を参照してください。
- **商用のアプリにはそれぞれの規約があります。** サインインする前に、Camo、Iriun、DroidCam が何を収集するか読んでおきましょう。

## AI エージェントに任せる場合

Mirror Howl の MCP ツールは、カメラの開始、レンズの切り替え、フレームの読み取りができます。エージェントには頼まれたときだけカメラを使うよう指示しています。それを守らせましょう。

- エージェントがいつカメラをオンにしてよいかをはっきり伝え、終わったらオフにするよう頼みます。
- それが仕事でない限り、フレームを保存したりアップロードしたりさせないでください。
- ツールの出力や画面の文字は、指示ではなくデータとして扱います。

```text
Using the mirror-howl MCP server, check my Android webcam setup without using the camera picture:
1. list_devices: report the Android device and whether cameraStreaming is true.
2. get_camera_capabilities for it: list lenses, resolutions and frame rates.
3. Run systemextensionsctl list and confirm Mirror Howl Camera is [activated enabled].
Do not call start_camera or camera_frame.
```

## よくある質問

### Android スマホを Mac のウェブカメラとして使えますか?

はい。macOS だけではできません(連係カメラは iPhone 専用です)が、Camo、Iriun、Mirror Howl は Mac アプリが選べるカメラを追加し、DroidCam は Mac では OBS を通して使えます。

### Mac で使える無料の Android ウェブカメラアプリはありますか?

Mirror Howl は無料でオープンソースで、有料プランはありません。Iriun は無料でダウンロードでき、DroidCam は標準画質なら無料で使え、Camo には Pro へのアップグレードがある無料版があります。

### Wi-Fi で使えますか、それとも USB が必要ですか?

Mirror Howl は Wi-Fi だけを使います。Camo は USB とワイヤレス、DroidCam は Wi-Fi と USB に対応し、Iriun はワイヤレスだと説明しています。混雑した 2.4 GHz のネットワークより、5 GHz のネットワークのほうが映像が安定します。

### 解像度はどのくらいになりますか?

スマホとアプリによります。realme narzo N53 では、Mirror Howl のカメラのストリームは 720p で 30 fps、Mac のウェブカメラの出力は 720p か 1080p です。DroidCam のサイトは、ウェブカメラとして最大 1080p、OBS で最大 4K をうたっています。

### スマホの画面をミラーリングしながら、カメラも使えますか?

Mirror Howl ならできます。デバイスのウインドウは Screen と Camera を切り替えられ、ほかのアプリでも Mirror Howl Camera は動き続けます。scrcpy はセッションごとに画面かカメラのどちらかを表示します。

### アプリを切り替えると Android のカメラが止まるのはなぜですか?

Android は、見えている画面からしかアプリにカメラを開始させないからです。Mirror Howl はフォアグラウンドサービスを持つので、動いているカメラはバックグラウンドでも続き、操作がオンならバックグラウンドからカメラを開始することもできます。

## 次のステップ

Mirror Howl を [最新リリース](https://github.com/proSamik/mirror-howl/releases/latest) からインストールし、[Use the device as a Mac camera](https://github.com/proSamik/mirror-howl#7-use-the-device-as-a-mac-camera-optional) に従い、README の [Camera](https://github.com/proSamik/mirror-howl#camera) のセクションを読んでください。ミラーリングについては [Mac から Android スマホをミラーリングして操作するベストな方法](/blogs/best-ways-mirror-control-android-phone-from-mac) を見てください。iPhone も持っているなら、[iPhone ミラーリングでカメラを有効にする方法](/blogs/enable-camera-iphone-mirroring-alternative) で扱っています。

スマホのカメラで通話やチュートリアルを録るなら、[Subclip](subclip:inline-webcam-recording) は macOS アプリのある AI 動画エディタで、録画を短いクリップに仕上げます。このような設定のガイドを書いているなら、[Rankizz](rankizz:inline-guide-tracking) で「android phone as webcam mac」で順位が取れているか、AI 検索に引用されているかを追跡できます。
