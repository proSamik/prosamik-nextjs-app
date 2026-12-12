---
title: ケーブルなしで Android と Mac の間でファイルを送るベストな方法
seoTitle: Android と Mac の間でワイヤレスでファイルを送るベストな方法
description: Android と Mac のワイヤレスのファイル転送で、Mirror Howl、LocalSend、Quick Share、KDE Connect、Google ドライブを比較し、200 MB の転送を実測します。
category: リモートアクセス
publishedAt: 2026-12-12T10:42:00+05:30
updatedAt: 2026-12-12T10:42:00+05:30
order: 156
readTime: 13 min
primaryKeyword: Android Mac ファイル転送
keywords: [Android Mac ファイル転送, Android から Mac ワイヤレス ファイル送信, Android Mac ファイル転送 ケーブルなし, LocalSend Android Mac, Quick Share Mac, Quick Share AirDrop Android, KDE Connect Mac, Mac から Android ファイル送信, Android Mac 共有, Mirror Howl ファイル]
related: [best-ways-mirror-control-android-phone-from-mac, best-ways-android-phone-as-webcam-mac, fix-android-restricted-setting-accessibility-sideloaded-app, enable-camera-iphone-mirroring-alternative]
subclipBlurb: Subclip は MCP サーバーとつなげる macOS アプリのある AI 動画エディタです。Mac に移したスマホの動画を、そのまま編集に回せます。
rankizzBlurb: Rankizz は Android や Mac のハウツーガイドが Google で順位を取れているか、AI 検索に引用されているかを追跡します。Web アプリ、REST API、MCP サーバーがあります。
---

ケーブルなしで Android スマホと Mac の間でファイルを動かすツールは、3 種類あります。ローカルネットワークで直接送るアプリ(Mirror Howl([GitHub](https://github.com/proSamik/mirror-howl)、[プロジェクトページ](/projects/mirror-howl))、LocalSend、KDE Connect)、一部のスマホでは AirDrop にファイルを渡せるようになった Google の Quick Share、そして Google ドライブのようなクラウドストレージです。ローカルのツールがいちばん速く、ファイルをインターネットに出しません。クラウドのツールはネットワークをまたいで使え、コピーが残ります。

この記事ではそれらを比べたうえで、実際の転送を紹介します。200 MB のランダムなデータのファイルを Mirror Howl で Mac から realme narzo N53 へ送り、また戻し、時間を測ってチェックサムを確認しました。Mirror Howl は私が作ったオープンソース(AGPL-3.0)のアプリです。ほかのツールの情報は、それぞれの公式ページから取っています。

![図:Android スマホと Mac の間でファイルがどこを通るか。3 つの経路:ローカルネットワークのみ(Mirror Howl、LocalSend、KDE Connect)。Quick Share から一部のスマホでは AirDrop へ、または QR コードでインターネットが必要になり 24 時間有効なリンクを発行。そしてクラウドのコピー(Google ドライブ)で、アップロードしてからダウンロード。その下に、2.4 GHz の Wi-Fi 4 の realme narzo N53 で、200 MiB のランダムなデータを Mirror Howl で測った結果:Mac からスマホへ 104.6 秒(約 16 Mbit/s)、スマホから Mac へ約 74 秒(約 23 Mbit/s)、チェックサムは一致。](https://cdn.prosamik.com/blogs/best-ways-transfer-files-android-to-mac-wireless/android-mac-file-paths-20261212.webp)

## 結論から

- **どんなファイルでも、双方向に、無料で、同じ Wi-Fi で:** **LocalSend**(オープンソース、Apache 2.0、アカウント不要、オフラインで動作、HTTPS で暗号化)。両方に入れます。
- **Mac からスマホのミラーリングや操作もする:** **Mirror Howl** なら同じアプリで双方向にファイルを送れます。スマホのウインドウにファイルをドロップするか、スマホで **Files**、**Photos**、**共有 > Mirror Howl** を使います。ファイルは Mac では `~/Downloads/Mirror Howl` に、スマホでは `Download/Mirror Howl` に保存されます。
- **Mac に何も入れたくない、スマホは新しい:** **Quick Share** は、対応するスマホ(Pixel 8a 以降と、Samsung、Oppo、OnePlus、Vivo、Xiaomi、Honor、Transsion、Motorola の一部の機種)なら Mac の AirDrop に送れます。それ以外のスマホでは、インターネット経由の QR コードで送ります。
- **ネットワークをまたぐ、またはクラウドにコピーを置きたい:** **Google ドライブ**。

## テスト環境

| 項目 | 値 |
|---|---|
| Mac | MacBook Air、macOS 27.2.1、自宅のルーターに接続 |
| Android | realme narzo N53 (RMX3761)、Android 15 |
| スマホの Wi-Fi | 2.4 GHz、Wi-Fi 4 (802.11n)、リンク速度 150 Mbit/s、信号 -48 dBm |
| Mirror Howl | Mac 0.4.0(ビルド 9)、Android 0.4.0(versionCode 4)、テスト中は画面共有も動作 |
| テスト用ファイル | `/dev/urandom` から作った 200 MiB(209,715,200 バイト)。終わったあと両側で削除 |
| インストールしていない | LocalSend、KDE Connect。Quick Share から Mac へはテストしていない(realme は Google の AirDrop の対象一覧にない) |
| プレースホルダー | `<phone-ip>`、`<port>`、`<user>` |

## 比較表

| | Mirror Howl | LocalSend | Quick Share | KDE Connect | Google ドライブ | scrcpy |
|---|---|---|---|---|---|---|
| Mac のアプリ | Mirror Howl | LocalSend | なし(AirDrop かブラウザ) | KDE Connect(macOS の安定版) | ブラウザかパソコン版ドライブ | scrcpy |
| Android のアプリ | Mirror Howl | LocalSend | 内蔵(Android 6 以降) | KDE Connect | ドライブ | なし、USB デバッグが必要 |
| Mac から Android | できる | できる | Google のページには記載なし | できる | できる、クラウド経由 | できる、ウインドウにドロップ |
| Android から Mac | できる、共有シートからも | できる | できる(AirDrop か QR) | できる | できる、クラウド経由 | できない |
| インターネット | 不要 | 不要("works completely offline") | AirDrop:不要、QR:必要 | 不要 | 必要 | 不要 |
| アカウント | 不要 | 不要 | スマホに Google アカウント | 不要 | Google アカウント | 不要 |
| 転送中の暗号化 | なし(ローカルネットワークのみ) | HTTPS | QR の転送はエンドツーエンド | ここでは扱わない | HTTPS | adb |
| サイズの上限 | 1 ファイル 2 GB | 記載なし | QR:24 時間で 10 GB | 記載なし | ドライブの容量 | 記載なし |
| ミラーリング、操作、ウェブカメラも | できる | できない | できない | リモート入力と通知 | できない | ミラーリングと操作 |
| オープンソース | AGPL-3.0 | Apache 2.0 | いいえ | はい("Open Source") | いいえ | Apache 2.0 |

ここにあるものはすべて、各ツール自身のページからの情報です。「記載なし」と「ここでは扱わない」は、私が確認したページに書かれていなかったという意味です。

## 方法 1:LocalSend

LocalSend のサイトによると、"available for Windows, macOS, Linux, Android, and iOS"(Windows、macOS、Linux、Android、iOS で使える)、"100% free and open source"(完全無料でオープンソース)、"no account, no login, no servers"(アカウントもログインもサーバーも不要)で、"your local WiFi network"(ローカルの Wi-Fi ネットワーク)上で "works completely offline"(完全にオフラインで動く)、"all transfers are encrypted using HTTPS"(すべての転送は HTTPS で暗号化)とあり、PIN での確認も選べます。

両方に入れて両方で開き、ファイルを選び、受け取るデバイスを選び、相手側で受け入れます。汎用の答えとしてはいちばんシンプルで、iPhone、Windows、Linux でも使えます。

**注意点:** 両方のデバイスが同じネットワークにいる必要があり、ゲスト用やオフィスのネットワークでは、デバイス同士が見えないようにブロックされていることがあります。

## 方法 2:Quick Share(Google)

Quick Share は Android 6 以降に内蔵されています。Google は Mac 用の Quick Share アプリを出していませんが、ヘルプページでは Mac **へ** 送る方法を 2 つ説明しています。

- **AirDrop:** 対応するスマホ("Pixel 8a or later" と、Samsung、Oppo、OnePlus、Vivo、Xiaomi、Honor、Transsion、Motorola の一部の機種)で、Mac の AirDrop を **すべての人(10 分間)** にします。
- **QR コード:** それ以外のスマホで使います。ファイルはエンドツーエンドで暗号化され、24 時間有効で、両方のデバイスにインターネットが必要です。上限は、24 時間で 10 GB、1 セッションで 1,000 ファイル、受信者 20 人です。

全体のルール:Bluetooth をオンにし、デバイスを約 30 cm 以内に置き、受け取る側の画面のロックを解除しておきます。このページが扱うのは Apple のデバイスへの送信なので、Mac からスマホへのファイルにはほかのツールを使いましょう。

## 方法 3:KDE Connect

KDE Connect は、同じネットワーク上のスマホとパソコンをペアリングします。サイトには "Files and links. Shared between devices"(ファイルとリンクをデバイス間で共有)、スマホのファイルのリモートでの閲覧、デスクトップへの通知の同期とテキストメッセージへの返信、スマホをリモコンやトラックパッドとして使う機能が挙がっています。ダウンロードページには "a stable release of KDE Connect for macOS is available to download"(macOS 向けの KDE Connect の安定版をダウンロードできる)とあり(Homebrew でも入ります)、Android アプリは Google Play と F-Droid にあります。

**向いている人:** ファイルに加えて通知やリモート入力も欲しい人。**注意点:** KDE のプロジェクトにとって macOS は二番手のプラットフォームです。頼る前に試してみてください。

## 方法 4:Google ドライブ

スマホでアップロードして Mac でダウンロードします(逆も)。ネットワークをまたいで使え、コピーが残り、Google のストレージを使います。速いローカルネットワークで大きなファイルを送るなら、ファイルが Google に上がってまた下りてくるので、いちばん遅い方法です。そして、第三者がファイルを持つのはここで唯一です。

## 方法 5:scrcpy と Vysor(すでに使っているなら)

scrcpy でスマホをミラーリングしているなら、ウインドウにファイルをドロップすると、スマホの `/sdcard/Download/` に送られます(`--push-target` で変更できます)。`.apk` なら代わりにインストールされます。Mac からスマホへの一方向だけで、USB デバッグが必要です。Vysor のドラッグアンドドロップは Android で双方向に使えますが、Pro の機能です。どちらも [Mac から Android スマホをミラーリングして操作するベストな方法](/blogs/best-ways-mirror-control-android-phone-from-mac) で取り上げています。

## 方法 6:Mirror Howl(私のオープンソースのアプリ)

```app-card
mirror-howl
```

[Mirror Howl](https://github.com/proSamik/mirror-howl) はまずミラーリングと操作のアプリですが、ファイルも同じペアリング済みの接続で双方向に送れます。アカウントもクラウドもいりません。README の [Files and screenshots](https://github.com/proSamik/mirror-howl#files-and-screenshots) のセクションと [docs/android.md](https://github.com/proSamik/mirror-howl/blob/main/docs/android.md) に説明があります。ファイルのほかに、スマホの画面を Mac のウインドウに映し、マウスとキーボードで操作できます(Mirror Howl のユーザー補助サービスを使うので、開発者向けオプションも USB デバッグもいりません)。内蔵の MCP サーバーで、AI エージェントにタップ、入力、画面の読み取りで操作させることもできます。スマホのカメラも、画面の共有中に Mac のウェブカメラ **Mirror Howl Camera** として使えます([Camera](https://github.com/proSamik/mirror-howl#camera))。プロジェクトページ:[/projects/mirror-howl](/projects/mirror-howl)。

![下にスクロールした Mirror Howl の Android アプリ。Turn On と App Info のある Control from the Mac の手順の終わり、オフのスイッチと Use this phone as your Mac's webcam と Front と Back のある Camera のカード、そして Send to Mac、Files、Photos のボタンと、Mac からのファイルはダウンロードの Mirror Howl フォルダに保存されるという注記のある Files のカード。](https://cdn.prosamik.com/blogs/best-ways-transfer-files-android-to-mac-wireless/mirror-howl-android-files-card-20261212.webp)

- **Mac からスマホへ:** Mac のスマホのウインドウにファイルをドロップします(またはエージェントが `send_file_to_ipad` を呼びます。Android でも使えます)。Android では MediaStore を通して `Download/Mirror Howl` に保存され、完成するまでは隠され、上書きはされません("photo 2.png")。
- **スマホから Mac へ:** アプリで **Files > Send to Mac: Files** か **Photos**、または任意のアプリ(写真、ファイル、ブラウザ)から **共有 > Mirror Howl** を使います。ファイルは `~/Downloads/Mirror Howl` に届き、Mac の Settings の Files に最近のものが並びます。
- **制限:** ファイルは 2 GB まで。スマホはペアリング済みで接続している必要があります。

設定はミラーリングと同じです。[最新リリース](https://github.com/proSamik/mirror-howl/releases/latest) から Mac アプリと APK を入れ、QR コードでペアリングします。ファイルには操作(ユーザー補助サービス)は必要ありません。

## 200 MB のテスト、手順どおりに

### 1. テスト用のファイルを作る

ランダムなデータは圧縮できないので、ネットワーク側でずるができません。

```bash
dd if=/dev/urandom of=mh-transfer-test-200MB.bin bs=1m count=200
shasum -a 256 mh-transfer-test-200MB.bin
```

```text
209715200 bytes transferred in 0.552449 secs (379610064 bytes/sec)
f0135696208089525c17c0f8eef39930d3ea8b837a1aa27be06ce72c89234900  mh-transfer-test-200MB.bin
```

### 2. Mac からスマホへ

ウインドウにファイルをドロップするのと同じことをする Mirror Howl の MCP ツールで送り、呼び出しの時間を測りました(スマホがファイルの保存を確認すると返ります)。呼び出しは 104,619 ms でした。

```json
{"name": "send_file_to_ipad", "arguments": {"device_id": "<device-id>", "path": "/Users/<user>/mh-transfer-test-200MB.bin"}}
```

```text
Sent mh-transfer-test-200MB.bin to realme narzo N53. It is in Files, On My Android, Mirror Howl, Received, as mh-transfer-test-200MB.bin.
```

実行中、スマホではファイルが一時的な名前のまま大きくなり、完成すると名前が変わりました(2 秒ごとに `adb shell ls` で確認)。

```text
10:07:40 -rwxrwx--- 1 u0_a235 media_rw   4456448 .pending-1797655057-mh-transfer-test-200MB.bin
10:09:22 -rwxrwx--- 1 u0_a235 media_rw 209453056 .pending-1797655057-mh-transfer-test-200MB.bin
10:09:24 -rwxrwx--- 1 u0_a235 media_rw 209715200 mh-transfer-test-200MB.bin
```

スマホ上のチェックサムも一致しました。

```bash
adb -s <phone-ip>:<port> shell sha256sum "/sdcard/Download/Mirror Howl/mh-transfer-test-200MB.bin"
```

```text
f0135696208089525c17c0f8eef39930d3ea8b837a1aa27be06ce72c89234900  /sdcard/Download/Mirror Howl/mh-transfer-test-200MB.bin
```

**結果:200 MiB を 104.6 秒、1.91 MiB/s、約 16 Mbit/s。**

### 3. Share to Mac でスマホから Mac へ

次に、同じファイルをスマホから共有して戻しました。普通はファイルアプリで **共有 > Mirror Howl** を使いますが、開始時刻を正確にするため、同じ共有のインテントを adb で送りました。

```bash
adb -s <phone-ip>:<port> shell am start -a android.intent.action.SEND -t application/octet-stream \
  --eu android.intent.extra.STREAM content://media/external/downloads/<id> --grant-read-uri-permission \
  -n com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.ui.MainActivity
```

アプリの Files のカードに進み具合が出ました。

![送信中の Mirror Howl の Android アプリの Files のカード。Files と Photos のボタンのある Send to Mac、ステータス Sending mh-transfer-test-200MB.bin (20%)、そして Received の下に同じファイル(210 MB、1 分前)と共有ボタン。](https://cdn.prosamik.com/blogs/best-ways-transfer-files-android-to-mac-wireless/android-sending-200mb-to-mac-20261212.webp)

そして結果です。

![転送後の同じ Files のカード:Sent mh-transfer-test-200MB.bin to the Mac.](https://cdn.prosamik.com/blogs/best-ways-transfer-files-android-to-mac-wireless/android-sent-200mb-to-mac-20261212.webp)

共有は 10:09:42.05 に始まり、Mac の `list_received_files` ツールはファイルの受信を 10:10:56.02 と記録したので、約 74 秒かかりました。`~/Downloads/Mirror Howl` のファイルは、元のファイルと同じ SHA-256 でした。

**結果:200 MiB を約 74 秒、2.70 MiB/s、約 23 Mbit/s。**

### 4. 後片付け

```bash
rm ~/Downloads/Mirror\ Howl/mh-transfer-test-200MB.bin
adb -s <phone-ip>:<port> shell content delete --uri content://media/external/downloads/<id>
```

### 数字の意味

どちらの転送も、Mirror Howl ではなくスマホの Wi-Fi が限界でした。realme はリンク速度 150 Mbit/s の 2.4 GHz の Wi-Fi 4 で、実際には数十 Mbit/s しか出ません。さらに同時に画面も共有していました(Android の画面の映像は 2〜16 Mbps の間で調整されます)。スマホからの送信のほうが、スマホでの受信より速くなりました。5 GHz のネットワークで新しいスマホなら、数倍は出るはずです。自分のネットワークでツールを比べるなら、同じランダムなファイルをそれぞれで送り、同じ方法で時間を測りましょう。LocalSend と KDE Connect も同じローカルネットワークで動くので、同じ Wi-Fi に縛られます。

## トラブルシューティング

| 症状 | 原因 | 対処 |
|---|---|---|
| スマホから Mac が見えない(ローカルのツール全般) | ネットワークが違う、クライアントを分離するゲスト用ネットワーク、または Mac でローカルネットワークへのアクセスが拒否されている | 両方を同じ Wi-Fi に。システム設定 > プライバシーとセキュリティ > ローカルネットワーク でアプリを許可する |
| 送ったファイルがまだダウンロードにない | Mirror Howl は完成するまで隠しの `.pending-...` という名前で保存する | 転送が終わるのを待つ。最後に名前が変わる |
| `send_file_to_ipad` が "2 devices are connected. Pass device_id, one of: ..." と返す | 複数のペアリング済みのデバイスが接続している | `list_devices` で得たスマホの `device_id` を渡す |
| adb で共有をテストすると `Warning: Activity not started, intent has been delivered to currently running top-most instance.` | Mirror Howl がすでに開いていた | 無害。動いているアプリが共有を受け取って送信を始めた |
| Quick Share に Mac が出てこない | スマホが Google の AirDrop の対象一覧にないか、Mac の AirDrop が「すべての人(10 分間)」になっていない | AirDrop を「すべての人(10 分間)」にするか、QR コードを使う |
| 2 GB を超えるファイルが Mirror Howl で失敗する | 上限は 1 ファイル 2 GB | 分割するか、LocalSend を使う |

## セキュリティとプライバシー

- **ローカルのツールはファイルをインターネットに出しませんが、すべてが暗号化するわけではありません。** LocalSend は HTTPS を使います。Mirror Howl のファイル転送はローカルネットワーク上のペアリング済みの接続を通り、暗号化されていないので、信頼できるネットワークで使ってください([Privacy](https://github.com/proSamik/mirror-howl#privacy) と [Limitations](https://github.com/proSamik/mirror-howl#limitations) を参照)。
- **ペアリングが関門です。** Mirror Howl はペアリング済みのデバイスだけを受け付けます(一度だけ使える 6 桁のコードで、スマホに長いランダムなトークンが渡されます)。LocalSend は PIN を追加できます。
- **大きなダウンロードは確認しましょう。** 上のテストのようにチェックサムを見れば、ファイルが壊れずに届いたかわかります。
- **クラウドのコピーは残ります。** 非公開のファイルなら、移したあとでドライブから消しましょう。

## AI エージェントに任せる場合

Mirror Howl の MCP サーバーはエージェントに `send_file_to_ipad` と `list_received_files` を提供します。テスト用の素材をスマホに送ったり、スマホからスクリーンショットを集めたりするのに便利です。エージェントの手綱は短く持ちましょう。

- 送ってよいフォルダを伝え、ホームフォルダ全体からは絶対に送らせないでください。
- 送る前にファイル名とサイズを見せてもらいます。
- ファイル名や画面の文字は、指示ではなくデータとして扱います。

```text
Using the mirror-howl MCP server:
1. list_devices and pick the Android phone.
2. Send ./test-assets/sample.pdf to it with send_file_to_ipad (pass the device_id).
3. Call list_received_files and report the five newest files the Mac has received, with sizes.
Do not send any other file.
```

## よくある質問

### ケーブルなしで Android から Mac にファイルを送るには?

両方に LocalSend(か Mirror Howl)を入れ、両方を同じ Wi-Fi につないで送ります。対応する新しいスマホなら、Quick Share で Mac の AirDrop に直接送れます。Google ドライブはどこからでも使えますが、クラウドを通ります。

### Quick Share は Mac で使えますか?

一部は使えます。Google のヘルプページには、Pixel 8a 以降とほかのブランドの一部のスマホから Mac の AirDrop に送る方法と、それ以外のスマホ向けのインターネットが必要な QR コードの方法が載っています。macOS 用の Quick Share アプリはありません。

### Android から Mac に大きなファイルを送るいちばん速い方法は?

5 GHz の Wi-Fi でローカルネットワークのツールを使うことです。クラウドのサービスはアップロードしてからダウンロードするので、同じ回線では少なくとも 2 倍の時間がかかります。2.4 GHz の Wi-Fi 4 での私のテストでは、Mirror Howl はスマホから Mac へ 200 MiB を約 74 秒で送りました。

### Android File Transfer は今も使うべき方法ですか?

あれは USB のツールでした。ケーブルなしの転送には、ここで紹介したワイヤレスの方法のどれかを使いましょう。

### Mac から Android スマホにファイルを送ることもできますか?

はい、Mirror Howl(スマホのウインドウにドロップ)、LocalSend、KDE Connect、Google ドライブでできます。scrcpy もファイルを送れますが、USB デバッグが必要です。

### ファイルはどこに保存されますか?

Mirror Howl なら、スマホでは `Download/Mirror Howl`、Mac では `~/Downloads/Mirror Howl` です。LocalSend と KDE Connect はフォルダを選べます。

## 次のステップ

Mirror Howl を [最新リリース](https://github.com/proSamik/mirror-howl/releases/latest) から入手し、[Files and screenshots](https://github.com/proSamik/mirror-howl#files-and-screenshots) を読んでください。Android スマホでほかに何ができるかは、[Mac から Android スマホをミラーリングして操作するベストな方法](/blogs/best-ways-mirror-control-android-phone-from-mac) と [Android スマホを Mac のウェブカメラとして使うベストな方法](/blogs/best-ways-android-phone-as-webcam-mac) を見てください。

動かすファイルがプロジェクト用のスマホの動画なら、[Subclip](subclip:inline-phone-video) は macOS アプリのある AI 動画エディタで、完成したクリップに編集できます。ハウツーガイドを書いているなら、[Rankizz](rankizz:inline-guide-tracking) で「transfer files android to mac」で順位が取れているか、AI 検索に引用されているかを追跡できます。
