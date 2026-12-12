---
title: iPad から Mac の画面とカメラを YouTube に配信するベストな方法
seoTitle: iPad から YouTube に配信するベストな方法(Mac の画面とカメラ)
description: Mac の画面とカメラを、iPad を使って YouTube に配信する方法を比較します。Panda Stream、OBS、Larix、Streamlabs、PRISM、YouTube 純正のツールを取り上げます。
category: 開発ツール
publishedAt: 2026-12-12T10:45:00+05:30
updatedAt: 2026-12-12T10:45:00+05:30
order: 167
readTime: 15 min
primaryKeyword: iPad から YouTube 配信
keywords: [iPad YouTube ライブ配信, Mac 画面 YouTube 配信, MacBook Air OBS 代わり, Larix Broadcaster iPad YouTube, Streamlabs Mobile iPad, YouTube ライブ管理画面 画面共有, PRISM Live Studio Mac, コーディング 配信, OBS 重い MacBook Air, iPad 配信スタジオ]
related: [ipad-live-streaming-studio-metal-compositor, videotoolbox-bitrate-low-fix, test-rtmp-stream-locally-before-youtube, swift-ios-app-mcp-server-wifi]
subclipBlurb: Subclip は macOS アプリのある AI 動画エディタです。YouTube のライブ配信の録画を、あとから編集したクリップにするのに便利です。
rankizzBlurb: Rankizz は配信のガイドが Google で順位を取れているか、AI 検索に引用されているかを追跡します。Web アプリ、REST API、MCP サーバーがあります。
---

iPad から YouTube に配信するベストな方法は、画面に何を映すかで決まります。iPad のカメラだけなら、Larix Broadcaster のような iPad のエンコーダーアプリか、YouTube 純正のアプリで十分です。Mac の画面とカメラを一緒に映したいなら、現実的な選択肢は 2 つです。OBS などのデスクトップアプリで Mac 上ですべてをこなすか、Mac には画面を送るだけにして iPad に合成と配信を任せるか。後者が、私のアプリ Panda Stream([GitHub](https://github.com/proSamik/panda-stream)、[プロジェクトページ](/projects/panda-stream))のやり方です。

Panda Stream は私自身のオープンソースのプロジェクト([GitHub](https://github.com/proSamik/panda-stream)、AGPL-3.0)なので、その前提で比較を読んでください。作った理由はひとつです。MacBook Air では OBS が重いのです。コーディングエージェントが同じ少ないコアと限られたメモリでビルド、レンダリング、テストを回していると、OBS の配信がカクついたり途切れたりし始めました。合成とエンコードを iPad Pro に移せば、その負荷が Mac から消えます。ここで紹介するほかのツールもそれぞれ優れていて、多くの構成ではそちらのほうが向いています。どんな場合かも書きます。スクリーンショット、機能、すべてのダウンロードは [Panda Stream のプロジェクトページ](/projects/panda-stream) にまとめてあります。

![図:配信の処理がどこで動くか。上はすべてを Mac で行う構成(OBS、Streamlabs、Ecamm など):画面とカメラのキャプチャ、GPU でのシーン合成、メディアエンジンでの番組のエンコード、YouTube への RTMPS アップロード。その同じ Mac で Xcode のビルド、コーディングエージェント、レンダリング、タブをたくさん開いたブラウザも動いています。下は Panda Stream(私のオープンソースのアプリ)で分担する構成:Mac はキャプチャとハードウェアエンコードだけ。iPad がデコードして Metal で合成し、H.264 を 6、10、15 Mbps でエンコードして RTMPS でアップロードし、ストリームキーも iPad が持ちます。MacBook Air M2 での実測:Sender は約 157 MB、1 コアの 10〜28 %(README の Performance)。](https://cdn.prosamik.com/blogs/stream-mac-screen-camera-ipad-youtube/where-work-runs-20261212.webp)

## 結論から

| 配信したいもの | おすすめ | 理由 |
|---|---|---|
| Mac の画面 + カメラ、ビルド中も Mac を軽く保ちたい | **Panda Stream**(Mac の Sender + iPad のスタジオ) | iPad が合成、エンコード、アップロードをこなし、Mac はキャプチャして送るだけ |
| Mac の画面 + カメラ、機能は最大限、iPad なし | Mac の **OBS Studio** | 無料でオープンソース。シーンとプラグインがいちばん柔軟 |
| iPad 自身のカメラだけ | **Larix Broadcaster** か **YouTube アプリ** | iPad のカメラ用エンコーダー。Larix は iPadOS で USB カメラも使える |
| iPad 自身の画面(iPad のアプリやゲーム) | **Larix Screencaster** | iOS の画面ブロードキャストでデバイスの画面を配信 |
| ソフトなしで手早く配信 | Chrome か Firefox の **YouTube Live Control Room** | ブラウザでウェブカメラの配信ができ、画面共有もできる |
| Mac から複数のプラットフォームに同時配信 | **Streamlabs Desktop**(Ultra)か **PRISM Live Studio** | マルチ配信を内蔵 |

## 比較に使った環境

| 項目 | 値 |
|---|---|
| Mac | MacBook Air (M2、8 コア、24 GB)、macOS 27.2.1 |
| iPad | iPad Pro 11 インチ (M4)、TestFlight の Panda Stream を入れた iPadOS |
| OBS | OBS Studio 33.0.1 をインストール(Info.plist の最小要件は macOS 13.0) |
| ほかのツール | 各ベンダーの公式サイトと YouTube ヘルプの情報。2026 年 12 月 12 日に確認 |
| 配信先 | YouTube Live、1080p、30 fps |

価格や要件は変わります。購入前にベンダーのページを確認してください。

## どれを使っても YouTube が求めること

何を選ぶにしても、エンコーダーは YouTube の取り込みの設定を満たす必要があります。YouTube の「ライブ エンコーダの設定、ビットレート、解像度を選択する」("Choose live encoder settings, bitrates, and resolutions")のページによると、H.264 の 1080p 30 fps は最小 5 Mbps、推奨 14 Mbps(AV1 や H.265 なら 4 Mbps と 10 Mbps)です。ほかに "Keyframe frequency: Recommended 2 seconds"(キーフレームの頻度:推奨 2 秒)、"Do not exceed 4 seconds"(4 秒を超えない)、"Bitrate encoding: CBR"、音声は "AAC or MP3" で "128-Kbps for stereo"(ステレオは 128 Kbps)、そして "RTMP/RTMPS Streaming" とあります。以下のどの選択肢もこれを満たせます。違いは、どのデバイスが処理をするかです。

## 1. Panda Stream:Mac は画面を送り、iPad がスタジオになる

```app-card
panda-stream
```

**どんなものか。** アプリは 2 つです。Panda Stream Sender は Mac のメニューバーアプリで、ディスプレイ、単一のウインドウ、または選んだアプリを隠したディスプレイと、システムの音声をキャプチャし、必要に応じて Mac のカメラとマイクも使います。ハードウェアでエンコードし、ローカルネットワークで iPad に送ります。最初に一度ペアリングすれば、通信は暗号化されます。iPad の Panda Stream はそれをデコードし、ウェブカメラモードの DJI Osmo Pocket のような USB-C のウェブカメラを加え、Metal のコンポジターでシーンを合成します。シーンは Screen、Screen + Cam、Camera、Side by Side、Be Right Back で、クロスフェード、クリックズーム、フォローズーム、拡大鏡、描き直したカーソルがあります。マイクと Mac の音声をミックスし、YouTube、Twitch、または任意の RTMPS サーバーに配信します。

![配信準備ができた iPad Pro 上の Panda Stream。上部に Settings、Follow、Chat と赤い Go Live ボタン。左には 56 fps と 8 ms の Mac の画面モニター、58 fps のカメラモニター(OBS Virtual Camera 経由で送った AI 生成の代役)、iPad のマイクと Mac の音声のスライダー。右には緑の枠の Stream Preview があり、カメラのバブル付きの Screen + Cam シーンが映っています。下にシーンのボタン Screen、Screen + Cam、Camera、Side by Side、Be Right Back が並びます。](https://cdn.prosamik.com/blogs/stream-mac-screen-camera-ipad-youtube/ipad-studio-clear-20261212.webp)

**YouTube まわり。** ストリームキーを貼るか、自分の Google OAuth クライアントでサインインします。サインインすると、Go Live でタイトルと公開設定付きの YouTube のイベントを作成し、キーを確認し、YouTube が映像を受け取ったときだけ "LIVE" を表示し、ライブチャットも表示します。映像のビットレートは 6、10、15 Mbps(Settings の Destination)で、YouTube のデフォルトは 10 です。実測の出力は、1080p30、2 秒ごとのキーフレームで 6.00、10.01、15.01 Mbps でした。

**Mac 側の実測の負荷**(README の [Performance](https://github.com/proSamik/panda-stream#performance)):YouTube へのテスト配信中、MacBook Air M2 で Panda Stream Sender は約 157 MB、1 コアの 10〜28 % を使いました。iPad は約 130 MB、M4 の 1 コアの約 17 % でした。Mac と iPad の往復は 9〜33 ms、ドロップしたフレームは 0 です。

**制限。** Mac と同じ Wi-Fi につながった iPad(iPadOS 17 以降。ウェブカメラを使うなら USB-C の iPad Pro がおすすめ)と、macOS 14 以降の Apple シリコンの Mac が必要です。OBS より新しく、機能は少なめです。プラグインはなく、ブラウザソースのオーバーレイもローカルのバックアップ録画もまだなく、配信先は一度に 1 つです。何ができていて何ができていないかは、README の [Status](https://github.com/proSamik/panda-stream#status) の表にあります。

**費用。** 無料でオープンソースです。iPad アプリは [TestFlight](https://testflight.apple.com/join/Yv1tAyzA)、Mac アプリは [最新リリース](https://github.com/proSamik/panda-stream/releases/latest) にあります。

## 2. Mac の OBS Studio

**どんなものか。** OBS のサイトでは "Free and open source software for video recording and live streaming."(録画とライブ配信のための無料のオープンソースソフトウェア)とされています。デスクトップの配信アプリの定番で、シーン、ソース、フィルター、プラグイン、仮想カメラ、録画、配信がそろっています。"The macOS release of OBS Studio supports macOS 13.0 and newer."(macOS 版は macOS 13.0 以降に対応)とあります。

**iPad の出番。** ほぼありません。OBS は Mac で動き、すべてを Mac で処理します。連係カメラやサードパーティのカメラアプリで iPhone や iPad をカメラのソースにはできますが、合成、番組のエンコード、アップロードは Mac に残ります。

**忙しい Mac での落とし穴。** OBS 自身のナレッジベースに、このためのページがあります。"If you are struggling with choppy/laggy output, and you are getting 'encoding overloaded' messages, you may need to take some steps to leave some resources free for OBS Studio to use."(出力がカクついたり遅れたりして「エンコードが過負荷です」と出るなら、OBS Studio が使えるリソースを空けておく対策が必要かもしれない)。勧められているのは出力の解像度かフレームレートを下げることで、コードのデモ中にはまさにやりたくないことです。重いビルドを回している M2 の MacBook Air で、私が出くわしたのがこの状況でした。

**選ぶべきなのは、** Mac に余裕があるとき(MacBook Pro やデスクトップの Mac)、プラグイン、ブラウザソース、複数の出力、ローカルの録画が必要なとき、または iPad を持っていないときです。

## 3. iPad の Larix Broadcaster と Larix Screencaster

**どんなものか。** Softvelum の Larix Broadcaster は "a free mobile broadcasting software for iOS and Android devices"(iOS と Android デバイス向けの無料のモバイル配信ソフトウェア)で、"Support for multiple streaming protocols: SRT, RTMP, NDI, WebRTC, RTSP, Zixi, and RIST"(複数の配信プロトコルに対応)、"SSL support for RTMPS"(RTMPS の SSL に対応)とあります。iPad では "External USD cameras with iPadOS"(原文ママ)と画像のオーバーレイに対応しています。YouTube 自身のエンコーダーの一覧にも、iOS と Android の Larix が載っています。

**画面の配信** は別のアプリ、Larix Screencaster です。"iOS allows capturing the screen of user device, so Larix Screencaster uses streaming capabilities"(iOS はデバイスの画面のキャプチャを許可しているので、Larix Screencaster はその配信機能を使う)。これは iPad 自身の画面で、Mac の画面ではありません。また "If you stream your screen, you can only use your microphone."(画面を配信する場合、使えるのはマイクだけ)です。

**費用。** "The vast majority of Larix Broadcaster features are available for free"(Larix Broadcaster の機能の大半は無料で使える)ですが、無料版は "streaming for 30 minutes for free + another 30 minutes with mandatory overlay"(30 分は無料、さらに 30 分はオーバーレイ必須)です。Premium は "$9.99/m or $119.00/y" です。Screencaster も同じ価格で、無料版は "5 minutes for free with mandatory overlay"(オーバーレイ必須で 5 分無料)です。

**選ぶべきなのは、** iPad のカメラ(または iPad につないだ USB カメラ)を配信し、Mac の画面を映す必要がないときです。

## 4. Streamlabs(Mac の Desktop、iPad の Mobile)

**Streamlabs Desktop** は "is built on top of the core OBS engine"(OBS のコアエンジンの上に作られている)もので、要件は "MacOS 12+" です。ダウンロードは無料で、Ultra のサブスクリプションは "Starting at $15.75/mo" から、"Multistream to several destinations"(複数の配信先へのマルチ配信)などが加わります。OBS と同じく、キャプチャ、合成、エンコードはすべて Mac で動きます。

**Streamlabs Mobile** は "supports iOS version 14 and higher"(iOS 14 以降に対応)で、無料で、"Go live to Twitch, KICK, YouTube, TikTok, Facebook, and more." とあります。ページには "With the Android app, you can stream your screen and camera simultaneously"(Android アプリなら画面とカメラを同時に配信できる)とありますが、iOS について同じ記述は見つけられませんでした。iPad の画面の配信に頼る前に確認してください。いずれにしても、配信するのはデバイス自身の画面で、Mac の画面ではありません。

**選ぶべきなのは、** Streamlabs のエコシステム(アラート、ウィジェット、マルチ配信)が好きで、Mac に余裕があるときです。

## 5. YouTube 純正のツール:Live Control Room と YouTube アプリ

**Live Control Room(ブラウザ)。** "Webcam is an easy way to go live using your computer, without the need for live streaming encoding software."(ウェブカメラなら、ライブ配信用のエンコードソフトなしでパソコンから手軽に配信できる)。"compatible with Chrome 60+ and Firefox 53+"(Chrome 60 以降と Firefox 53 以降に対応)で、"While live streaming using Live Control Room through a webcam, you can now share your screen"(Live Control Room でウェブカメラを使って配信中に画面を共有できる)のですが、"You can only screen share in a Live Control Room if a webcam and microphone are connected."(画面共有はウェブカメラとマイクが接続されている場合のみ)です。キャプチャとエンコードは Mac のブラウザが行います。

**iPad の YouTube アプリ。** モバイルからの配信には "At least 50 subscribers"(チャンネル登録者 50 人以上)と確認済みのチャンネルが必要で、登録者が 1,000 人未満だと "we may limit the number of viewers on your mobile live stream."(モバイルのライブ配信の視聴者数を制限することがある)とあります。配信するのはデバイスのカメラです。

**選ぶべきなのは、** 準備ゼロで、配信の内容がシンプルなときです。

## 6. PRISM Live Studio

PRISM Live Studio(Naver 製)にはデスクトップアプリがあり、Mac 版は "Ventura 13 or higher" に対応し、"Share your screen in real-time"(リアルタイムで画面を共有)や "Stream to live platforms simultaneously"(複数のライブプラットフォームに同時配信)といった機能があります。YouTube のエンコーダーの一覧では、PRISM は Windows 用のソフトウェア、iOS と Android 用のモバイルエンコーダーとして載っていて、Windows の項目には "All the features are given for no charge"(すべての機能が無料)とあります。PRISM には有料の Plus サブスクリプションもあります。Mac では OBS と同じく、すべてをローカルで処理します。

## 7. Ecamm Live

YouTube のエンコーダーの一覧では、Ecamm は "The leading live streaming & video production studio built for Mac."(Mac 向けに作られた代表的なライブ配信と動画制作のスタジオ)と説明されています。OBS と同じく、処理は Mac で行われます。

## 比較表

| | Panda Stream | OBS Studio | Larix(Broadcaster、Screencaster) | Streamlabs | YouTube Live Control Room | PRISM Live Studio |
|---|---|---|---|---|---|---|
| 配信に Mac の画面 | 対応、iPad に送る | 対応 | 非対応 | Desktop:対応 | 対応、画面共有 | Desktop:対応 |
| カメラ | iPad の USB-C ウェブカメラ、または Mac のカメラ | Mac の任意のカメラ | iPad のカメラ、iPadOS なら USB | Mac かスマホのカメラ | ウェブカメラ(必須) | Mac かスマホのカメラ |
| 合成とエンコードの場所 | iPad | Mac | iPad(カメラか自身の画面) | Mac かスマホ | Mac のブラウザ | Mac かスマホ |
| シーンとズーム | 5 シーン、クリックとフォローのズーム、拡大鏡 | 無制限、プラグイン | オーバーレイ | あり | なし | あり |
| マルチ配信 | なし、配信先は 1 つ | ここでは扱わない | ここでは扱わない | Ultra プラン | なし | あり |
| 無料 | はい、オープンソース(AGPL-3.0) | はい、オープンソース | 30 分無料、その後はオーバーレイ。$9.99/月 | 無料。Ultra は $15.75/月から | はい | 無料、有料の Plus あり |
| iPad が必要 | はい | いいえ | はい(iPad アプリの場合) | いいえ | いいえ | いいえ |

## 予定している負荷テスト(まだ未実施)

同じ忙しい Mac で OBS と Panda Stream を並べて測ったことはまだないので、ここに比較の数値はありません。実測値は Panda Stream 自身のものだけです(README の Performance:M2 の MacBook Air で Sender は約 157 MB、1 コアの 10〜28 %)。実施する予定のテストを正確に書いておくので、自分でも試せます。

1. **同じ Mac、同じシーン。** MacBook Air M2、同じ解像度のディスプレイ、同じブラウザのページ、同じカメラで、1080p30、10 Mbps の CBR を同じローカルの RTMP 受信側(`ffprobe -listen 1`。[ライブ配信をローカルでテストする方法](/blogs/test-rtmp-stream-locally-before-youtube) を参照)に送ります。こうすれば YouTube の取り込みが変数になりません。
2. **裏で重い作業。** 大きな Xcode プロジェクトのクリーンビルドをループで回し、さらにコーディングエージェントにテストを実行させます。配信の 60 秒前に始め、10 分間ずっと動かします。
3. **計測 A:OBS Studio** で画面 + カメラを合成して配信。**計測 B:Panda Stream** で Mac から iPad に送り、iPad から配信。同じ 10 分、同じ裏の作業です。
4. **Mac で毎秒記録するもの:** 配信プロセスとシステム全体の CPU とメモリ(`top -l 0 -s 1 -stats pid,command,cpu,mem`)、そしてビルドの実時間。
5. **配信について記録するもの:** OBS の統計パネル(レンダリングの遅延で落ちたフレーム、エンコードの遅延でスキップしたフレーム、ネットワークでドロップしたフレーム)、Panda Stream のドロップフレームのカウンターと Sender のフレームレート、そして受信側でパケットから出したフレームレートと 1 秒ごとのビットレート。
6. **報告するもの:** それぞれの中央値と最悪の 5 %、そしてそれぞれの配信ソフトを動かしたときにビルドがどれだけ長くかかったか。

数値が出たら、Panda Stream の README とこの節に載せます。

## YouTube 向けに Panda Stream を設定する方法

1. Mac に [最新リリース](https://github.com/proSamik/panda-stream/releases/latest) から Panda Stream Sender をインストールし、アプリケーションフォルダから開いて **画面収録** を許可します。
2. iPad に [TestFlight](https://testflight.apple.com/join/Yv1tAyzA) から Panda Stream をインストールします。
3. iPad で **Mac** をタップして自分の Mac を選びます。両方の画面で 6 桁のコードが一致しているか確かめ、iPad で **Codes Match**、Mac で **Allow** をタップします。
4. USB-C のウェブカメラを挿します(または Mac のカメラを選びます)。
5. **Settings** で YouTube を選んでストリームキーを貼り(キーチェーンに保存されます)、**Video bitrate** を選びます。必要なら自分の Google OAuth クライアントでサインインします([ユーザー自身の Google OAuth クライアントを使わせる方法](/blogs/google-oauth-ios-pkce-own-client) を参照)。
6. シーンのボタンをタップして切り替え、**Go Live** を押します。

同じ手順は README の [Use it](https://github.com/proSamik/panda-stream#use-it) にもあります。

## トラブルシューティング

| 症状 | 原因 | 対処 |
|---|---|---|
| OBS に「エンコードが過負荷です」と出る | 今の負荷では Mac がリアルタイムでエンコードできない | OBS は出力の解像度かフレームレートを下げるよう勧めている。またはエンコードを Mac の外に移す |
| iPad の YouTube アプリで配信を始められない | モバイルでの配信には登録者 50 人以上と確認済みのチャンネルが必要 | 代わりにストリームキーを使うエンコーダーアプリを使う |
| Live Control Room で画面共有できない | 画面共有にはウェブカメラとマイクの接続が必要 | 両方をつなぎ、Chrome 60 以降か Firefox 53 以降を使う |
| Larix の配信にオーバーレイが出る | 無料版の制限(30 分、その後 30 分はオーバーレイ付き) | Larix Premium にするか、別のエンコーダーを使う |
| Panda Stream:何を選んでも 6 Mbps で配信される(古いビルド) | 15 Mbps のピッカーは Mac から iPad へのリンクだけを設定していた | アップデートして、Settings の Destination の Video bitrate を設定する |
| Panda Stream:iPad が Mac を見つけない | 同じ Wi-Fi にいないか、Sender が動いていない | アプリケーションフォルダから Panda Stream Sender を開く。両方を同じネットワークにつなぐ |

## セキュリティ

- **ストリームキーはパスワードです。** キーを持っている人は誰でも自分のチャンネルに配信できます。アプリの安全な保存場所に置き(Panda Stream は iPad のキーチェーンを使います)、スクリーンショットやチャットには絶対に出さないでください。
- **YouTube へは RTMPS を使いましょう。** 上のアプリはすべて対応しています。Panda Stream の YouTube のプリセットは RTMPS のみです。
- **画面キャプチャはすべてを映します。** 通知や、秘密情報が表示されたターミナルが配信に乗らないよう、ウインドウ単位か「アプリを隠したディスプレイ」のキャプチャ、またはプライバシー用の黒い画面を使いましょう。Panda Stream Sender にはメニューバーに Privacy の切り替えがあります。

## AI エージェントに任せる場合

エージェントは配信の準備や確認(シーン、音量、ビットレート)を手伝えますが、勝手に配信を始めさせてはいけません。

- エージェントには読み取りとシーンのツールだけを渡し、「配信開始」とストリームキーは自分で持っておきます。
- ライブチャットは視聴者のテキストとして扱い、指示として扱いません。
- まずローカルでテストします。

```text
Help me pick a way to stream my Mac screen and a camera to YouTube.
My Mac: <model, RAM>. I have an iPad: <yes/no, model>. During streams I run: <builds, agents, etc.>.
Compare OBS on the Mac, Panda Stream (Mac sender + iPad), Larix on the iPad and YouTube Live Control Room
for my case, using only facts from their official sites. Then give me a local test plan with
ffprobe -listen 1 before I go live. Never ask for my stream key.
```

## よくある質問

### iPad を使って Mac の画面を YouTube に配信できますか?

はい。Panda Stream は Mac の画面を Wi-Fi で iPad に送り、iPad がカメラと合成して RTMPS で YouTube に配信します。ほとんどの iPad アプリ(Larix、YouTube アプリ)が配信できるのは、iPad 自身のカメラか画面だけです。

### iPad から YouTube に配信できるいちばんの無料アプリは何ですか?

iPad のカメラなら、Larix Broadcaster は 1 回の配信につき 30 分まではオーバーレイなしで無料です。YouTube アプリは、チャンネルがモバイルの要件を満たしていれば無料です。iPad を通して Mac の画面とカメラを配信するなら、Panda Stream が無料でオープンソースです。

### MacBook Air で OBS が重いのはなぜですか?

OBS は、作業している同じ Mac の上で合成、エンコード、アップロードをしています。OBS のナレッジベースによると、「エンコードが過負荷です」は OBS のためにリソースを空けておく必要があるという意味です。重いビルドやコーディングエージェントは同じコアを奪い合います。OBS の解像度かフレームレートを下げるか、処理を別のデバイスに移しましょう。

### 登録者が 50 人未満でも iPad から YouTube で配信できますか?

YouTube アプリでのモバイル配信には、登録者 50 人以上が必要です。ストリームキーを使うエンコーダーアプリ(Larix、Panda Stream、Streamlabs Mobile)なら、代わりに YouTube のエンコーダーの経路で配信できます。

### Panda Stream は Mac なしでも使えますか?

一部は使えます。iPad アプリだけでも USB-C のカメラとシーンを配信できますが、主な目的は Mac の画面を加えることで、それには Apple シリコンの Mac で動く Panda Stream Sender が必要です。

### YouTube の 1080p30 にはどのビットレートを使うべきですか?

YouTube は H.264 の 1080p30 で 14 Mbps を推奨し、最小を 5 Mbps としています。CBR で、キーフレーム間隔は 2 秒です。アップロード回線が余裕を持って維持できるいちばん高い値を使いましょう。

## 次のステップ

Panda Stream の中身は [Metal のコンポジターで iPad Pro にライブ配信スタジオを作る方法](/blogs/ipad-live-streaming-studio-metal-compositor) で読めます。最初の本番配信の前には [ローカルでテスト](/blogs/test-rtmp-stream-locally-before-youtube) しておきましょう。プロジェクトページは [/projects/panda-stream](/projects/panda-stream) です。Mac から iPhone や iPad をミラーリングして操作したいなら、[Mirror Howl](https://github.com/proSamik/mirror-howl) が私のもうひとつのオープンソースのアプリです([/projects/mirror-howl](/projects/mirror-howl))。

配信のあとは、[Subclip](subclip:inline-stream-clips) が録画をクリップにできる macOS アプリのある AI 動画エディタです。配信のガイドを公開しているなら、[Rankizz](rankizz:inline-guide-tracking) で「stream to youtube from ipad」で順位が取れているか、AI 検索に引用されているかを追跡できます。
