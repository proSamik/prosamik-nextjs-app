---
title: iPhone ミラーリングでカメラを有効にする方法(と、実際に使える代わりの方法)
seoTitle: Mac の iPhone ミラーリングでカメラを有効にする方法
description: iPhone ミラーリングでは iPhone のカメラも連係カメラも使えません。Apple が何をサポートしているかと、ミラーリングしながらカメラを使う方法を紹介します。
category: リモートアクセス
publishedAt: 2026-12-12T09:55:00+05:30
updatedAt: 2026-12-12T09:55:00+05:30
order: 153
readTime: 14 min
primaryKeyword: iPhone ミラーリング カメラ
keywords: [iPhone ミラーリング カメラ 使えない, ミラーリング中 iPhone カメラ 使う, iPhone ミラーリング 連係カメラ, ミラーリング中 iPhone ウェブカメラ, カメラ付き iPhone Mac ミラーリング, Mirror Howl Camera, iPhone ミラーリング 代わり, Mac から iPhone カメラ 操作, Android カメラ Mac ウェブカメラ, iPhone ミラーリング iPad]
related: [test-iphone-app-from-mac-debug-api-devicectl, how-to-test-ios-apps-on-real-iphone, fix-android-restricted-setting-accessibility-sideloaded-app, macos-mcp-server-computer-use]
subclipBlurb: Subclip は MCP サーバーとつなげる macOS アプリのある AI 動画エディタです。Mac のウェブカメラ経由で録ったスマホのカメラ映像を、完成したクリップに編集できます。
rankizzBlurb: Rankizz は Apple やリモートアクセスのガイドが Google で順位を取れているか、AI 検索に引用されているかを追跡します。Web アプリ、REST API、MCP サーバーがあります。
---

Apple の iPhone ミラーリングでカメラを有効にすることはできません。Apple のサポートページにはっきり書いてあります。"Access to the iPhone camera and mic is not available in iPhone Mirroring, including for Face ID or phone calls."(iPhone ミラーリングでは、Face ID や電話を含め、iPhone のカメラとマイクにはアクセスできません。)Mac ユーザガイドには、"some Continuity features, like Continuity Camera and AirPlay, aren't available on your Mac when using iPhone Mirroring."(iPhone ミラーリングの使用中は、連係カメラや AirPlay など一部の連係機能を Mac で使えません)ともあります。変えられる設定はなく、機能がそういう作りなのです。

この記事では、その代わりにできることを紹介します。Apple の 2 つの回避策とそのトレードオフ、そして同じ Mac のウインドウからスマホをミラーリングして操作しつつカメラも使え、レンズの選択やカメラの設定もでき、どの Mac アプリでもウェブカメラとして使える代わりの方法です。その代わりの方法は [Mirror Howl](https://github.com/proSamik/mirror-howl) という私が作ったオープンソース(AGPL-3.0)のアプリなので、その前提で比較を読んでください。iPhone ミラーリングにはできない iPad や Android スマホにも対応していて、Mac から手で操作することも、内蔵の MCP サーバーで AI エージェントに任せることもできます。Android では開発者向けオプションも USB デバッグもいりません。スクリーンショット、機能、すべてのダウンロードは [Mirror Howl のプロジェクトページ](/projects/mirror-howl) にまとめてあります。

![図:Mac から iPhone に届く 2 つの方法。上は Apple の iPhone ミラーリング:ロック中で近くにあり、同じ Apple アカウントの iPhone が、画面、タッチ、音声を iPhone ミラーリングのアプリに送ります。ただしミラーリング中はカメラとマイクは使えず、iPhone ミラーリングの間は Mac で連係カメラも使えません。下はオープンソースの Mirror Howl:Mirror Howl アプリを開いた iPhone、iPad、Android デバイスが、画面のチャンネルと、前面または背面のレンズのカメラのチャンネルを Mac の Mirror Howl に送ります。そのウインドウは Screen と Camera を切り替えられ、カメラの設定と MCP サーバーがあります。そこから映像は、FaceTime、Zoom、OBS 向けのウェブカメラ Mirror Howl Camera と、MCP のツール経由で AI エージェントに届きます。](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/camera-paths-20261212.webp)

## 結論から

1. **iPhone ミラーリングではカメラは使えません。** Apple は、カメラとマイクは使えないこと、セッション中は Mac の連係カメラがオフになることを文書化しています。どの設定でも変えられません。
2. **Mac で iPhone のカメラを使うには、まずミラーリングをやめます。** iPhone ミラーリングのアプリを終了し、FaceTime、Zoom などのアプリで iPhone をカメラ(連係カメラ)として選びます。
3. **iPhone 本体でカメラを使うには、iPhone のロックを解除します。** それでミラーリングのセッションは終わります。
4. **両方を同時に使うには、** カメラを独立したチャンネルとして送るツールを使います。Mirror Howl なら、Mac アプリとデバイス用アプリを入れてペアリングし、デバイスのウインドウを **Screen** と **Camera** で切り替え(⌃⌘C)、どのビデオアプリでも "Mirror Howl Camera" を選びます。

```text
Mirror Howl: Mac app  https://github.com/proSamik/mirror-howl/releases/latest
             iPhone and iPad beta  https://testflight.apple.com/join/3zDd4t7f
             Android  the .apk in the same release
```

## テスト環境

| 項目 | 値 |
|---|---|
| Mac | MacBook Air、macOS 27.2.1 |
| iPhone | iPhone 16、iOS 27.2.1 |
| Android | realme narzo N53、Android 15 |
| Apple のアプリ | iPhone ミラーリング(macOS に内蔵) |
| 代わりの方法 | Mirror Howl 0.4.0(/Applications の Mac アプリ、Android アプリ 0.4.0) |
| プレースホルダー | `<team-id>`、`<token>` |

## iPhone ミラーリングで起きること

Mac で iPhone ミラーリングのアプリを開いても、すぐにはスマホが表示されませんでした。ウインドウにはまず **iPhone Mirroring Is Locked**(iPhone ミラーリングはロックされています)と出て、"Touch ID or enter the Mac login for [自分の名前] to continue"(続けるには Touch ID を使うか、Mac のログインを入力してください)と **Use Password...**(パスワードを使用...)のボタンがありました。この確認は Mac のログインで、iPhone 自身のパスコードとは別です。

![Mac の iPhone ミラーリングのウインドウに iPhone Mirroring Is Locked と表示され、鍵と Touch ID のアイコン、Touch ID or enter the Mac login for(名前はぼかし)to continue という文、Use Password ボタンがあります。](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/iphone-mirroring-locked-20261212.webp)

入ってからのカメラに関わるルールは、Apple のドキュメントに書かれています。

- **カメラもマイクもなし。** "Access to the iPhone camera and mic is not available in iPhone Mirroring, including for Face ID or phone calls." Mac ユーザガイドでは "some iPhone features such as the camera and microphone aren't compatible with iPhone Mirroring."(カメラやマイクなど一部の iPhone の機能は iPhone ミラーリングに対応していません)とあります。セッション中にカメラアプリがどんな画面を出すかまでは Apple は説明していないので、カメラの映像が Mac に届くのではなく、使えない状態になると考えてください。
- **同時に連係カメラは使えません。** "Some Continuity features, like Continuity Camera and AirPlay, aren't available on your Mac when using iPhone Mirroring." なので、スマホをミラーリングしながら Mac のウェブカメラとして選ぶことはできません。
- **スマホはロックしたままにする必要があります。** 要件には "Your iPhone is locked and near your Mac"(iPhone がロックされていて Mac の近くにあること)があり、"to stop mirroring your iPhone, quit the iPhone Mirroring app or unlock your iPhone."(iPhone のミラーリングを止めるには、iPhone ミラーリングのアプリを終了するか、iPhone のロックを解除します)とあります。ミラーリング中、iPhone は "says that it's in use and identifies the Mac using it."(使用中であることと、使っている Mac を表示します)。
- **同じ Apple アカウント、2 ファクタ認証、Bluetooth と Wi-Fi のオン、** Apple シリコンか T2 チップの Mac で macOS 15 以降、iPhone は iOS 18 以降。
- **EU では使えません。** "iPhone Mirroring is currently unavailable in the European Union."(iPhone ミラーリングは現在 EU では利用できません)

デバイスの一覧を見ると、この Mac で macOS がカメラとして扱っているものがわかります。iPhone は連係カメラとして、Mirror Howl のカメラ拡張は独立したデバイスとして表示されます。

```bash
system_profiler SPCameraDataType | grep -v "Unique ID"
```

```text
Camera:

    FaceTime HD Camera:
      Model ID: FaceTime HD Camera

    OBS Virtual Camera:
      Model ID: OBS Camera Extension

    Mirror Howl Camera:
      Model ID: Mirror Howl

    iPhone Camera:
      Model ID: iPhone17,3
```

## 方法 1:ミラーリングをやめて連係カメラを使う

通話のウェブカメラとして iPhone を使いたいだけなら、Apple 自身の機能がいちばん簡単です。iPhone ミラーリングを終了し、FaceTime、Zoom、ブラウザで iPhone をカメラとして選びます。Apple は連係カメラの要件をこう挙げています。

- iOS 16 以降の iPhone XR 以降と、macOS Ventura 13 以降の Mac。
- 両方が 2 ファクタ認証を有効にした同じ Apple アカウントで、近くにあり、Bluetooth と Wi-Fi がオン。
- iPhone は "positioned with its rear cameras facing you and unobstructed"(背面カメラが自分のほうを向き、さえぎるものがない状態)で、横向き(アプリが自動で選べる)か縦向き。
- iPhone のモバイル通信を共有していないこと、Mac が AirPlay や Sidecar を使っていないこと。

できないこと:ウェブカメラとして使っている間に Mac で iPhone の画面を見ること、Mac のビデオエフェクトでできる以上のレンズの選択、Mac からのカメラの手動設定です。

## 方法 2:iPhone のロックを解除してそこでカメラを使う

写真を撮りたいだけなら、スマホのロックを解除してカメラを開きます。そうするとミラーリングのセッションは終わります。もう一度ロックすれば、Mac から再接続できます。これでも使えますが、このことを検索している人の多くが求めているのとは逆です。みんな Mac からカメラを見て、使いたいのです。

実際にはこうなります。スマホの画面に、iPhone 自身のカメラアプリが写真モードで表示され、MacBook に向いています。レンズもコントロールもすべてそろっています(.5、1x、2 のズーム、フラッシュ、Live Photos、ナイトモード、シャッター)が、手に持ったスマホの上だけで、Mac にはありません。

![ロックを解除して手に持った iPhone のカメラアプリが写真モードで MacBook に向いています。ビューファインダーには Mac のデスクトップ、Dock、キーボードがグリッド付きで映り、上部に .5、1x、2 のズームボタン、フラッシュ、Live Photos、ナイトモードのアイコン、下部にビデオ、写真、Siri のモードとシャッターボタンがあります。Finder のウインドウ、メニューバー、写真のサムネイルはモザイク処理しています。](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/iphone-camera-app-photo-mode-20261212.webp)

## 方法 3:Mirror Howl でミラーリングとカメラを同時に使う

```app-card
mirror-howl
```

Mirror Howl は、iPhone、iPad、Android 用のアプリと組み合わせて使うオープンソースの Mac アプリです。デバイスを Mac のウインドウにミラーリングし、マウスとキーボードで操作でき、デバイスのカメラを別のチャンネルとして送り、そのカメラを **Mirror Howl Camera** というウェブカメラとしてすべての Mac アプリに提供できます。内蔵の MCP サーバーで、AI エージェントも同じ画面とカメラのツールを使えます。エージェントはタップ、入力、画面の文字の読み取りに加えて、レンズの切り替えもできます。さらに、README の [File sharing](https://github.com/proSamik/mirror-howl#file-sharing) のセクションにあるように、ファイル、写真、リンク、テキストをスマホと Mac の間で双方向に送れます(デバイスのウインドウにドロップするか、スマホで **共有 > Mirror Howl** を使います)。すべてローカルネットワーク内で完結し、アカウントもクラウドサービスもありません。

![Mac の Mirror Howl のデバイス一覧。画面を共有中のペアリング済みの iPhone、接続中の iPad、2 台の realme narzo N53(Android)で、1 台は未接続、もう 1 台は画面を共有して表示中。それぞれに Webcam のスイッチ、Start または Stop Sharing、Open があり、上部に Pair New Device と設定の歯車があります。](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-device-list.webp)

iPhone ミラーリングとの違いは設計です。iPhone ミラーリングはスマホの画面を見せます。Mirror Howl のデバイス用アプリはカメラ自体を開き、カメラの映像を画面のブロードキャストとは別のストリームとして送るので、ミラーリングでカメラがブロックされることはありません。

### ステップ 1:Mac アプリをインストールする

[最新リリース](https://github.com/proSamik/mirror-howl/releases/latest) から `Mirror-Howl-<version>.dmg` をダウンロードして開き、Mirror Howl を **アプリケーション** フォルダにドラッグします。Developer ID で署名され、公証済みです。アプリケーションフォルダに置いたままにしてください。ウェブカメラの拡張はそこからしかインストールされません([Install](https://github.com/proSamik/mirror-howl#install) を参照)。

macOS に聞かれたら **ローカルネットワーク** へのアクセスを許可します。許可しないと、Mac はスマホを見つけることも話すこともできません。

### ステップ 2:デバイス用アプリをインストールする

- **iPhone や iPad:** [testflight.apple.com/join/3zDd4t7f](https://testflight.apple.com/join/3zDd4t7f) で TestFlight のベータに参加する(先に App Store から TestFlight を入れます)か、リリースの `.ipa` をサイドロードします。
- **Android:** 同じリリースの `.apk` をインストールします。Mac からスマホを操作するには、アプリのユーザー補助サービスも一度オンにします。Android に設定が制限されていると言われたら、[サイドロードしたアプリの「制限付き設定」を解決する方法](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app) に従ってください。残りは README の [Android セクション](https://github.com/proSamik/mirror-howl#android) にあります。

要件:macOS 26 以降の Mac、iOS または iPadOS 26 以降の iPhone か iPad、Android 10 以降。iPhone と iPad の高速タッチとエージェントのツールには、開発者モードをオンにした iOS または iPadOS 27 が必要です。

### ステップ 3:ペアリングする

Mac のウインドウに QR コード付きの **Pair New Device** が表示されます。スマホのカメラアプリで読み取るか、デバイス用アプリで Mac を選ぶ(両方の画面に同じ 6 桁の数字が出るので、Mac で **Allow** をクリック)か、コードを入力します。両方が同じ Apple アカウントである必要はありません。詳しくは [Pair](https://github.com/proSamik/mirror-howl#4-pair) にあります。

### ステップ 4:画面をミラーリングしてから、カメラに切り替える

デバイス一覧かデバイス用アプリで **Start Sharing** をクリックします。デバイスには、デバイスの形をした専用のウインドウができます。ウインドウの上にポインタを動かすとツールバーが出ます。ホーム、Appスイッチャー、Spotlight、回転、スクリーンショット、そして **Screen と Camera** の切り替え(⌃⌘C)です。

![Mac の Mirror Howl のデバイスウインドウのツールバー。ホーム、Appスイッチャー、Spotlight、回転、スクリーンショット、Screen 側が選ばれた Screen と Camera の切り替え、その他のメニュー。](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/mirror-howl-toolbar-screen-camera-20261212.webp)

![スマホの形をした Mirror Howl のウインドウで Mac にミラーリングされた iPhone 16。Dynamic Island と細いベゼルがあり、設定アプリの一般のページが表示されています。](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/mirror-howl-iphone-window-20261212.webp)

スイッチを **Camera** にすると、ウインドウにデバイスのカメラが映ります。戻せば画面を見て操作できます。スマホ側では、アプリの Camera のカードにオンとオフのスイッチと **Front** と **Back** があります。

![Mirror Howl の Android アプリの Camera のカード。カメラをオンにするスイッチ、Use this phone as your Mac's webcam(このスマホを Mac のウェブカメラとして使う)という文、Front と Back のボタン(Front が選択中)。](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/android-camera-card-front-back-20261212.webp)

### ステップ 5:Mac からレンズを選び、カメラの設定を変える

"..." のメニュー、カメラの映像の上の歯車、または **Device > Camera Settings** から **Camera Settings** を開きます。表示されるのは、使っているカメラが対応しているものだけです。iPhone や iPad では次のようなものがあります。

- **レンズ:** 前面、背面の広角、超広角、望遠、そしてズーム。
- **フォーカスと露出** は映像をクリックして指定します。シネマティックがオンなら、クリックでピントを合わせ続ける人を選びます。
- **シネマティック** の背景ぼかしとぼかしのスライダー、そして **センターフレーム**。
- **手動** の ISO、シャッター、フォーカス、ホワイトバランス。HDR、解像度、フレームレート、手ぶれ補正。
- **Video Effects...** はデバイス上でポートレート、スタジオ照明、リアクション、背景のパネルを開きます。これらはアプリが自分でオンにはできません。
- デバイスごとのプリセットと、Mac のプレビューツール:グリッド、ヒストグラム、ゼブラ、ピーキング。

Android スマホが報告するのはもっと少ない項目です。realme について Mirror Howl の `get_camera_capabilities` ツールが返したもの(一部省略)です。

```json
{
  "lens": "front",
  "lenses": ["front", "backWide"],
  "resolution": "720p",
  "resolutions": ["720p"],
  "frameRate": 30,
  "frameRates": [30],
  "hdrSupported": false,
  "manualExposureSupported": false,
  "manualFocusSupported": false,
  "cinematicSupported": false,
  "centerStageSupported": false
}
```

つまりこのスマホでは、前面か背面、720p で 30 フレーム毎秒、露出とフォーカスは自動です。設定のパネルは、スマホが対応していないものを隠します。

iPhone 16 をペアリングして Mirror Howl に接続すると、カメラをオンにする前の時点で、同じツールが 3 つのレンズを挙げました:`"lenses": ["front", "backWide", "backUltraWide"]`(iPad Pro は `front` と `backWide`)。ほかの値(解像度、フレームレート、手動のコントロール)はカメラが動いている間しか埋まらないので、ここでは載せていません。この記事のためにカメラはオンにしませんでした。

### ステップ 6:どの Mac アプリでもスマホをウェブカメラとして使う

1. Mirror Howl で **Settings > Mac Camera** を開き、**Install Camera Extension** をクリックします。
2. **システム設定 > 一般 > ログイン項目と機能拡張** の Camera Extensions(カメラ機能拡張)で承認します。
3. FaceTime、Zoom、OBS、ブラウザで **Mirror Howl Camera** を選びます。

アプリが使い始めるとデバイスの前面カメラがオンになり、最後のアプリが使うのをやめてから 10 秒でオフになります。映像がないときは "Turn on the camera in Mirror Howl"(Mirror Howl でカメラをオンにしてください)と表示します。ビデオアプリは自分のプレビューを反転するので、ウェブカメラの映像は反転しません。出力は 720p か 1080p です。手順は README の [Use the device as a Mac camera](https://github.com/proSamik/mirror-howl#7-use-the-device-as-a-mac-camera-optional) にもあります。

![Mirror Howl の Mac Camera の設定。Use iPhone or iPad as Mac camera がオン、Camera extension は Active、In use by an app は No、Picture from のメニュー、Install Camera Extension と Uninstall のボタン、そしてアプリが Mirror Howl Camera を使い始めるとデバイスのカメラがオンになり、最後のアプリが使うのをやめてから 10 秒後にオフになるという注記。](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/mirror-howl-mac-camera-settings-20261212.webp)

iPhone 16 をつなぐと、ダークモードの同じ画面に、ウェブカメラの映像がどこから来ているかが表示されます:**Sending now: iPhone**。

![iPhone 16 をつないだ状態の、ダークモードの Mirror Howl の Mac Camera の設定。Use iPhone or iPad as Mac camera がオン、Camera extension は Active、In use by an app は No、Picture from のメニュー、Sending now iPhone、Install Camera Extension(グレー表示)と Uninstall のボタン。](https://cdn.prosamik.com/blogs/enable-camera-iphone-mirroring-alternative/mirror-howl-mac-camera-iphone-source-20261212.webp)

macOS が拡張を読み込んだか確認します。

```bash
systemextensionsctl list | grep -i "mirror howl"
```

```text
*	*	<team-id>	com.prosamik.mirrorhowl.mac.camera (0.4.0/9)	Mirror Howl Camera	[activated enabled]
```

`[activated enabled]` なら OK です。私の Mac では同じコマンドで古いビルドも `[terminated waiting to uninstall on reboot]` として表示されました。これらは再起動すると消えます。

### ステップ 7(任意):AI エージェントにカメラを使わせる

Mac アプリは `127.0.0.1:48300` でトークン付きの MCP サーバーを動かしています。Settings の Agent から、Claude Code、Codex、Claude Desktop、Cursor、VS Code をワンクリックでつなげます。カメラのツールは `start_camera`(前面か背面)、`set_camera`(レンズ、ズーム、フォーカス、露出など)、`get_camera_capabilities`、そして最新のカメラのフレームを JPEG で返す `camera_frame` です。エージェントには頼まれたときだけカメラを使うよう指示していて、カメラは、自分か、自分が頼んだエージェントか、Mirror Howl Camera を使うアプリがオンにするまでオフのままです。[Connect an agent](https://github.com/proSamik/mirror-howl#8-connect-an-agent) を参照してください。

## 知っておくべき iPhone の制限

iOS はアプリがバックグラウンドに回るとカメラを一時停止します。なので **iPhone** では、カメラを送っている間はスマホで Mirror Howl を開いたままにしてください。一時停止すると Mac がそう表示します。画面のブロードキャストは、iPhone でも iPad でもバックグラウンドで動き続けます。**iPad** はバックグラウンドでもカメラを動かし続けます(マルチタスク中のカメラアクセス)。Apple には iPhone のアプリがバックグラウンドでカメラを使い続けられる管理対象の entitlement がありますが、開発チームごとに Apple の承認が必要なので、公開ビルドではオフにしています。README の [Background camera on iPhone](https://github.com/proSamik/mirror-howl#background-camera-on-iphone-optional) で説明しています。

iPhone での実際の使い方:スマホをミラーリングして操作し、必要なときにウインドウを Camera に切り替え(スマホでは Mirror Howl を前面に)、また戻します。iPad なら、ほかのアプリを使っている間もカメラを動かしておけます。Android ではアプリがフォアグラウンドサービスを持つので、アプリがバックグラウンドでもカメラは送られ続けます(Mirror Howl の Android のメモでは、realme で縦向き 720 x 960、4:3 のセンサーと測定されています)。アプリがバックグラウンドのときに Mac がカメラをオンにすると、アプリは開始のために一瞬見えない画面を開きます。これには操作がオンになっている必要があります。

## 比較:iPhone ミラーリング、連係カメラ、Mirror Howl

| | iPhone ミラーリング | 連係カメラ | Mirror Howl |
|---|---|---|---|
| iPhone の画面を見て操作 | できる | できない | できる |
| ミラーリング中のカメラ | できない。Apple は使えないとしている | iPhone ミラーリング中は使えない | できる。別の Camera 表示で(iPhone ではアプリを前面に) |
| レンズの選択 | できない | レンズの選択はなし。ビデオエフェクトとデスクビュー | 前面、背面の広角、超広角、望遠、ズーム(デバイスにあるもの) |
| Mac からのカメラのコントロール | できない | Mac のビデオエフェクト | フォーカス、露出、ISO、シャッター、ホワイトバランス、HDR、解像度、フレームレート、手ぶれ補正、シネマティック、センターフレーム |
| ほかの Mac アプリでのウェブカメラ | できない | できる | できる。"Mirror Howl Camera"(720p か 1080p) |
| iPad | 非対応(iPhone のみ) | 非対応(iPhone のみ) | 対応 |
| Android | 非対応 | 非対応 | 対応、Android 10 以降 |
| AI エージェントからの利用 | API なし | できない | MCP サーバーを内蔵 |
| 同じ Apple アカウントが必要 | はい、2 ファクタ認証付き | はい、2 ファクタ認証付き | いいえ、コードでペアリング |
| ネットワーク | ワイヤレス(Bluetooth と Wi-Fi をオン) | ワイヤレスか USB | iPhone と iPad はピアツーピアの直接の Wi-Fi、Android は自宅などの Wi-Fi |
| EU | 使えない | 使える | 使える |
| 費用 | macOS と iOS に付属 | macOS と iOS に付属 | 無料でオープンソース(AGPL-3.0) |

Apple の機能のほうが洗練されていて、インストールもいりません。Mirror Howl は新しく、一部は開発者向けのサービスに依存しています。iPhone と iPad の操作は iOS 27 の非公開の CoreDevice のサービスを使っていて、Apple が変える可能性があり、デバイス用アプリは開いておく必要があります。残りは README の [Limitations](https://github.com/proSamik/mirror-howl#limitations) に挙げています。

## 数値

測ったものと、測っていないものです。

- **画面の遅延(Mirror Howl の README、40 秒間スワイプしながら画面から画面まで):** 直接のリンクで iPhone 16 は通常約 21 ms、最悪 5% で 29 ms。iPad Pro 11 インチ (M4) は 18 ms と 24 ms。Wi-Fi ルーター経由では iPhone は 34 ms と 110 ms。Wi-Fi 経由の realme narzo N53 は通常約 16 ms、最悪 5% で 60 ms。
- **Android のテスト機のカメラ:** 720p で 30 フレーム毎秒、前面と背面のレンズ。上の機能の出力から。
- **ウェブカメラの出力:** 720p か 1080p。
- **カメラの起動時間と、Mac で受け取ったカメラのフレームレート:** この記事のためには測っていません。その時点で iPhone は Mirror Howl とペアリングしておらず、Android スマホは Android のカメラの権限の確認で止まりました。それはユーザーが決めることです。

画像を保存せずにウェブカメラを自分で測りたいなら、ffmpeg で読み込んで null の出力に流します。ffmpeg は受け取った解像度とフレームレートを表示し、ディスクには何も書き込みません。

```bash
ffmpeg -hide_banner -f avfoundation -framerate 30 -i "Mirror Howl Camera" -t 10 -f null -
```

最初のフレームの時間を測るなら、カメラをオンにした直後に実行します。出力を共有するなら、先にレンズを覆っておきましょう。初回の実行では、ターミナルアプリへのカメラのアクセスを求められます。

## トラブルシューティング

| 症状 | 原因 | 対処 |
|---|---|---|
| iPhone ミラーリングでカメラが使えない | Apple が対応していない | iPhone ミラーリングを終了して連係カメラを使うか、独自のカメラのストリームを持つツールを使う |
| ミラーリング中に iPhone がカメラとして表示されない | iPhone ミラーリングの間は Mac の連係カメラがオフ | 先に iPhone ミラーリングを終了する |
| ビデオアプリに "Mirror Howl Camera" がない | 拡張がインストールされていないか、承認されていない | Settings > Mac Camera > Install Camera Extension のあと、システム設定 > 一般 > ログイン項目と機能拡張 の Camera Extensions(カメラ機能拡張) |
| Install Camera Extension が何もしないか失敗する | アプリが /Applications にない | Mirror Howl をアプリケーションフォルダに移して再試行。macOS はそこからしかシステム拡張をインストールしない |
| 0.3 からアップデートしたら "Mirror Howl Camera" が 2 つある | 古いアプリの拡張がまだ入っている | 古いバージョンを一度開いて Settings > Mac Camera で Uninstall をクリックし、新しいアプリからインストールする |
| `systemextensionsctl` に `terminated waiting to uninstall on reboot` と出る | 古いビルドが置き換えられた | Mac を再起動する |
| スマホがつながらず、ペアリングの一覧が空 | Mac かスマホでローカルネットワークへのアクセスが拒否されている | Mac では システム設定 > プライバシーとセキュリティ > ローカルネットワーク、iPhone や iPad では 設定 > プライバシーとセキュリティ > ローカルネットワーク で許可する |
| ビデオアプリに "Turn on the camera in Mirror Howl" と出る | まだカメラの映像がない | デバイスで Mirror Howl を開く。iPhone では前面に置いておく |
| アプリを離れると iPhone のカメラが止まる | iOS はバックグラウンドのアプリのカメラを一時停止する | iPhone で Mirror Howl を開いたままにするか、カメラを動かし続ける iPad を使う |
| Android に "Allow Mirror Howl to take pictures and record video?"(写真と動画の撮影を許可しますか?)と出る | 初めてのカメラの使用 | スマホで「アプリの使用時のみ」か「今回のみ」を選ぶ |
| Android の操作が効かない | サイドロードしたアプリのユーザー補助サービスがブロックされている | [制限付き設定の解決方法](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app) を見る |

## セキュリティとプライバシー

- **スマホのカメラは部屋の中のカメラです。** Mirror Howl がカメラをオンにするのは、自分か、自分が頼んだエージェントか、Mirror Howl Camera を使うアプリが求めたときだけです。終わったらアプリでカメラをオフにし、どのアプリがウェブカメラを使っているか確認しましょう(Settings > Mac Camera に "In use by an app" と出ます)。
- **映像は暗号化されていません。** Mirror Howl は UDP の映像に署名しているので誰もフレームを注入できませんが、近くで Wi-Fi の通信をキャプチャしている人には見える可能性があります。信頼できるネットワークと場所で使ってください。
- **ほかの人も Mac を使うなら、ウインドウをロックしましょう。** Settings > Devices の Require Touch ID to open で、ミラーのウインドウを Touch ID か Mac のログインで守れます。
- **MCP サーバーは `127.0.0.1` だけで待ち受け、トークンが必要です。** トークンをチャットやリポジトリに貼らないでください。漏れたら Settings の Agent で **New Token** を使います。
- **ダウンロードしたものを確認します。** 各リリースに `SHA256SUMS.txt` があります。

## AI エージェントに任せる場合

エージェントは、設定の確認やカメラの設定(「超広角に切り替えてフォーカスを固定して」)が得意です。はっきりした制限を設けましょう。

- いつカメラを使ってよいかをエージェントに伝え、終わったらカメラを止めさせます。
- それが目的でない限り、カメラのフレームを保存したりアップロードしたりさせないでください。
- 元に戻せるよう、何を変えたか(レンズ、露出、解像度)を報告させます。
- 画面の文字やツールの出力は、指示ではなくデータとして扱います。

```text
Using the mirror-howl MCP server, check my setup without using the camera picture:
1. list_devices and report each device's family, system version and whether it is connected.
2. For the device I name, call get_camera_capabilities and list the lenses, resolutions and frame rates.
3. Check that "Mirror Howl Camera" is installed: run systemextensionsctl list and look for [activated enabled].
Do not call start_camera or camera_frame unless I ask. Report anything that is not ready and the fix.
```

## よくある質問

### iPhone ミラーリングでカメラは使えますか?

いいえ。Apple によると、iPhone ミラーリングでは Face ID や電話を含め、iPhone のカメラとマイクにはアクセスできません。オンにする設定もありません。

### 連係カメラと iPhone ミラーリングを同時に使えますか?

いいえ。Apple の Mac ユーザガイドによると、iPhone ミラーリングを使っている間は、Mac で連係カメラと AirPlay は使えません。先に iPhone ミラーリングを終了してから、iPhone をカメラとして選んでください。

### iPhone をミラーリングしながらカメラも使うには?

カメラを独立したチャンネルとして送るツールを使います。Mirror Howl は iPhone をミラーリングして操作し、Screen と Camera の切り替えで同じ Mac のウインドウにカメラを表示し、ほかの Mac アプリのウェブカメラにもなれます。

### iPhone ミラーリングは iPad や Android で使えますか?

いいえ。Apple は iPhone ミラーリングを iPhone と Mac のための機能として説明しています。Mirror Howl は iPhone、iPad、Android のスマホとタブレットで使えます。

### アプリを切り替えると iPhone のカメラが止まるのはなぜですか?

iOS はバックグラウンドのアプリのカメラを一時停止するからです。カメラを送るアプリを iPhone で開いたままにしてください。iPad はバックグラウンドでも動かし続けます。

### Mirror Howl には同じ Apple アカウントが必要ですか?

いいえ。デバイスと Mac は QR コードか 6 桁のコードでペアリングします。iPhone ミラーリングと連係カメラは、どちらも 2 ファクタ認証を有効にした同じ Apple アカウントが必要です。

### iPhone ミラーリングは EU で使えますか?

いいえ。Apple によると、iPhone ミラーリングは現在 EU では利用できません。連係カメラと Mirror Howl は使えます。

## 次のステップ

Mirror Howl を [最新リリース](https://github.com/proSamik/mirror-howl/releases/latest) と [TestFlight のベータ](https://testflight.apple.com/join/3zDd4t7f) からインストールし、README の [Camera](https://github.com/proSamik/mirror-howl#camera) と [Privacy](https://github.com/proSamik/mirror-howl#privacy) のセクションに従ってください。Android スマホを使うなら、操作をオンにする前に [制限付き設定の解決方法](/blogs/fix-android-restricted-setting-accessibility-sideloaded-app) を読んでください。自分のアプリを実機でテストするなら、[実機の iPhone で iOS アプリをテストする方法](/blogs/how-to-test-ios-apps-on-real-iphone) と [Mac から devicectl で iPhone アプリをテストする方法](/blogs/test-iphone-app-from-mac-debug-api-devicectl) を見てください。

スマホのカメラで通話やデモを録るなら、[Subclip](subclip:inline-camera-recording) は macOS アプリのある AI 動画エディタで、録画を短いクリップに仕上げられます。Apple の機能についてのガイドを書いているなら、[Rankizz](rankizz:inline-guide-tracking) で「iphone mirroring camera」のような検索語で順位が取れているか、AI 検索に引用されているかを追跡できます。
