---
title: VideoToolbox のビットレートが低い原因は?15 Mbps のはずが 6 で出ていた配信を直す
seoTitle: VideoToolbox のビットレートが低い?15 Mbps が 6 になる問題の直し方
description: VideoToolbox の H.264 配信が 15 Mbps を選んでも 6 Mbps で出る理由、ffprobe での測り方、ライブ配信に使うべきビットレート設定を解説します。
category: 開発ツール
publishedAt: 2026-12-12T10:35:00+05:30
updatedAt: 2026-12-12T10:35:00+05:30
order: 165
readTime: 15 min
primaryKeyword: VideoToolbox ビットレート
keywords: [VideoToolbox ビットレート 低い, VideoToolbox 固定ビットレート, kVTCompressionPropertyKey_AverageBitRate, kVTCompressionPropertyKey_DataRateLimits, kVTCompressionPropertyKey_ConstantBitRate, h264_videotoolbox ビットレート, HaishinKit ビットレート, RTMP ビットレート ffprobe 測定, iOS ライブ配信 ビットレート, YouTube 1080p ビットレート]
related: [test-rtmp-stream-locally-before-youtube, ipad-live-streaming-studio-metal-compositor, stream-mac-screen-camera-ipad-youtube, build-video-editor-app-iphone-swiftui]
subclipBlurb: Subclip は macOS アプリのある AI 動画エディタです。録画したテスト配信や、ビットレートの修正前後の比較を短いクリップにまとめるのに便利です。
rankizzBlurb: Rankizz は動画エンコードや配信のガイドが Google で順位を取れているか、AI 検索に引用されているかを追跡します。Web アプリ、REST API、MCP サーバーがあります。
---

VideoToolbox のビットレートが低いとき、原因はほぼ 3 つのどれかです。選んだビットレートがエンコーダーに届いていない(別のリンクの設定だったり、エンコーダーにはコードで固定した値が渡っていたり)。エンコーダーが平均ビットレートモードで動いていて、映像が単純なので単にビットが要らない。あるいは、見ている数字がそもそもエンコード後のビットレートではない(ヘッダーの値や、平滑化されたアップロードのカウンター)。私の場合は 1 つ目でした。iPad の配信アプリの設定に 15 Mbps の選択肢があったのに、YouTube に届く配信はいつも 6 Mbps でした。15 Mbps は Mac から iPad へのリンクを設定していただけで、配信用のエンコーダーには `bitRate: 6_000_000` が書き込まれていたからです。

この記事では、そのバグ、それを証明した測定、修正、そして Apple 自身のヘッダーによると VideoToolbox のビットレート関連のプロパティが実際に何を約束しているのかを順に見ていきます。アプリは [Panda Stream](https://github.com/proSamik/panda-stream) で、私が作ったオープンソース(AGPL-3.0)の iPad 用配信スタジオです。なので、ここに出てくるコードはすべて本物で公開されています。測定方法は、OBS、Larix、ffmpeg、自作アプリなど、どの RTMP エンコーダーにも使えます。スクリーンショット、機能、すべてのダウンロードは [Panda Stream のプロジェクトページ](/projects/panda-stream) にまとめてあります。

```app-card
panda-stream
```

![配信中の iPad Pro 上の Panda Stream。終了ボタンの横にタイマー 0:19、5,925 kbps、ドロップ 0。Mac の画面モニターは 48 fps と 20 ms、カメラモニター(OBS Virtual Camera 経由で送った AI 生成の代役)は 59 fps、Screen + Cam シーンの赤枠の Stream Preview にはカメラのバブルが映っています。](https://cdn.prosamik.com/blogs/videotoolbox-bitrate-low-fix/panda-stream-live-clear-20261212.webp)

![図:2 つの異なるリンクにある 2 つのビットレート設定。リンク 1 は、ローカル Wi-Fi 越しの Mac から iPad。Panda Stream Sender の Mac の画面を Mac to iPad の画質(デフォルトは 1440p60 で 15 Mbps、1080p60 で 10、1080p30 で 6)で HEVC にエンコードし、iPad がデコードして番組を合成します。リンク 2 は、アップロード回線を通る iPad から YouTube。修正前は Publisher にコードで bitRate 6_000_000 が固定されていました。修正後は Settings の Destination に Video bitrate のピッカーがあり、6、10、15 Mbps をプラットフォームごとに保存して、RTMPS 越しの H.264 1080p30 CBR として YouTube に送ります。リンク 1 で 15 Mbps を選んでも、リンク 2 は一度も変わっていませんでした。](https://cdn.prosamik.com/blogs/videotoolbox-bitrate-low-fix/two-bitrates-20261212.webp)

## 結論から

1. **実際に送られているものを測ります。** エンコーダーをローカルの RTMP リスナーに向け、1 秒ごとのパケットサイズを合計します:`ffprobe -listen 1 -i rtmp://0.0.0.0:1935/live/test -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0`。ストリームのヘッダーにあるビットレートは信用しないでください。送信側が書いた値にすぎません。
2. **何を選んでもぴったり 6.00 Mbps なら、** 設定がエンコーダーにつながっていません。UI から `VTCompressionSession`(HaishinKit を使っているなら `VideoCodecSettings`)まで値を追いかけます。
3. **静止した画面で目標よりずっと低いなら、** エンコーダーが平均ビットレートモードで、映像が単純です。`kVTCompressionPropertyKey_AverageBitRate` は長期的な目標で、「ハードリミットではない」("not a hard limit")ものです。取り込み側が一定のレートを求めるなら `kVTCompressionPropertyKey_ConstantBitRate`(macOS 13 と iOS 16 以降)を使います。
4. **目標を超えるなら、** 平均ビットレートに加えて `kVTCompressionPropertyKey_DataRateLimits`(一定時間あたりのバイト数のハードな上限)を設定します。
5. **同じリスナーで結果を確認します。** 1 秒ごとの映像のビットレート、フレームレート、キーフレーム間隔を見ます。

## テスト環境

| 項目 | 値 |
|---|---|
| Mac | MacBook Air (M2、8 コア、24 GB)、macOS 27.2.1 |
| iPad | iPad Pro 11 インチ (M4)、修正を入れた Panda Stream のビルド |
| 受信側 | Mac 上の ffprobe 9.0.2、`-listen 1` |
| ストリーム | H.264 High、1920 x 1080、30 fps、CBR、2 秒ごとのキーフレーム、AAC |
| iPad の RTMP ライブラリ | HaishinKit 2.3.3 |
| Panda での計測 | ローカルネットワーク越しに、設定(6、10、15 Mbps)ごとに 45 秒 |
| Mac だけでの計測 | 各 30 秒、ffmpeg 9.0.2 の `h264_videotoolbox` から `127.0.0.1` へ送信 |
| プレースホルダー | Mac の LAN アドレスは `<mac-ip>` |

## 症状:15 Mbps を選んで、6 Mbps で送られる

Panda Stream は 2 つに分かれています。Mac の Panda Stream Sender が画面をキャプチャして iPad に送り、iPad の Panda Stream が画面とカメラを合成して、その結果を YouTube や Twitch に配信します。iPad の Settings には **Quality** のピッカーがあって、いちばん上の選択肢は "1440p, 60 fps (15 Mbps)" でした。配信の画質に見えますが、違いました。

iPad のライブ表示は毎回同じで、約 6,000 kbps でした。このスクリーンショットは修正前のテスト配信のものです。

![配信中の iPad の Panda Stream の上部バー。左に Settings、Follow、Chat のボタン、右に配信タイマー 0:19、5,925 kbps、ドロップ 0、終了ボタン。](https://cdn.prosamik.com/blogs/videotoolbox-bitrate-low-fix/live-header-5925-kbps-20261212.webp)

「15 Mbps」を選んで 5,925 kbps というのは、誤差ではありません。動かない数字ということは、どこかに定数があるということです。

## 原因 1:設定がエンコーダーに届いていなかった

エンコーダーが 2 つ、ビットレートも 2 つあり、それぞれ別のリンクにありました。

- **Mac から iPad。** Mac が画面を HEVC でエンコードし、ローカル Wi-Fi で送ります。Quality のピッカーが設定していたのはこのリンクです。1440p60 で 15 Mbps(デフォルト)、1080p60 で 10 Mbps、1080p30 で 6 Mbps。
- **iPad から YouTube。** iPad が番組を 1080p30 で合成し、H.264 でエンコードして RTMPS で配信します。YouTube が目にするビットレートはこれだけです。

2 つ目のエンコーダーの設定は、`Publisher.swift` の static な定数でした。

```swift
static let videoSettings = VideoCodecSettings(
    videoSize: CGSize(width: 1_920, height: 1_080), bitRate: 6_000_000,
    profileLevel: kVTProfileLevel_H264_High_AutoLevel as String, scalingMode: .trim, bitRateMode: .constant,
    maxKeyFrameIntervalDuration: 2, allowFrameReordering: false, isLowLatencyRateControlEnabled: false,
    isHardwareAcceleratedEnabled: true, expectedFrameRate: 30)
```

つまり 15 Mbps にすると Mac から iPad への映像は確かにくっきりしました(iPad が合成に使う素材が良くなる)。でも YouTube に行く番組は、いつも 6 Mbps で再エンコードされていたのです。この値は書いた当時は Twitch 向けの妥当なデフォルトで、UI にはそれと違うことを示すものが何もありませんでした。

これが「VideoToolbox のビットレートが低い」バグでいちばんよくある形です。VideoToolbox は言われたとおりに動いていました。数字が不自然にきりのいい値で、まったく変わらないなら、エンコーダーそのものではなく、エンコーダーを設定している場所を探しましょう。

## どう測ったか

見えないものは直せません。そして iPad 自身の表示は、平滑化されたアップロードのカウンターです。私が知りたかったのは、エンコードされた映像そのもののビットレートを、1 秒ごとに、アプリの外から見た値でした。ffprobe は RTMP サーバーとして動けます。`-listen 1` で送信者を 1 つ待ち受け、`-show_entries packet=...` で音声や映像のパケットごとに 1 行出力します。FFmpeg のプロトコルのドキュメントでは、`listen` は "Act as a server, listening for an incoming connection."(サーバーとして動作し、接続を待ち受ける)と説明されています。

Mac では次のように実行します。

```bash
ffprobe -v error -listen 1 -i rtmp://0.0.0.0:1935/live/test \
  -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0 > pk15.csv
```

iPad では Panda Stream の Settings の Destination で **Custom RTMP(S)** を選び、サーバーを `rtmp://<mac-ip>/live`、ストリームキーを使い捨てのものにしました(ffmpeg のリスナーはどんなアプリ名とキーでも受け付けます)。そして Go Live を押して 45 秒配信し、End を押します。ファイルの先頭はこんな感じです(ストリームの種類、秒単位の表示時刻、バイト単位のサイズ、フラグ。`K` はキーフレームの印)。

```text
video,0.000000,5616,K__
audio,0.000000,6,K__
audio,0.021000,187,K__
audio,0.042000,259,K__
audio,0.063000,228,K__
```

あとは短い Python スクリプトでパケットを数字に変えます。最初の 3 秒(エンコーダーの立ち上がり)を飛ばし、1 秒ごとに映像のバイト数を合計し、キーフレームの間隔を測ります。

```python
import sys, csv, collections
rows = []
for line in open(sys.argv[1]):
    p = line.strip().split(',')
    if len(p) < 4 or p[0] not in ('video', 'audio'): continue
    rows.append((p[0], float(p[1]), int(p[2]), p[3]))
v = [r for r in rows if r[0] == 'video']; a = [r for r in rows if r[0] == 'audio']
t0 = v[0][1]
vs = [r for r in v if r[1] >= t0 + 3]
d = vs[-1][1] - vs[0][1]
vb = sum(r[2] for r in vs) * 8 / d
ab = sum(r[2] for r in a if r[1] >= t0 + 3) * 8 / d
keys = [r[1] for r in v if 'K' in r[3]]
gops = [round(b - a_, 2) for a_, b in zip(keys, keys[1:])]
print(f"duration {v[-1][1]-t0:.1f}s  video frames {len(v)}  fps {len(vs)/d:.2f}")
print(f"video {vb/1e6:.2f} Mbps  audio {ab/1e3:.0f} kbps  total {(vb+ab)/1e6:.2f} Mbps")
print("keyframe intervals", sorted(set(gops))[:6])
sec = collections.Counter()
for r in vs: sec[int(r[1] - t0)] += r[2] * 8
vals = [sec[k] / 1e6 for k in sorted(sec)][:-1]
print("per-second video Mbps min/median/max",
      round(min(vals), 2), round(sorted(vals)[len(vals)//2], 2), round(max(vals), 2))
```

ローカルの受信側を用意する手順は、代わりに使える MediaMTX も含めて [YouTube で本番配信する前にローカルでライブ配信をテストする方法](/blogs/test-rtmp-stream-locally-before-youtube) に詳しく書きました。

## 修正:Go Live のときにビットレートを渡す

修正は iPad 側の小さな 4 つのコミットでした。

**1. Publisher はビットレートを自分で持たず、受け取るようにします。** `videoSettings` を関数にし、`start(url:key:bitRate:)` が値を `setVideoSettings` まで渡します。

```swift
static func videoSettings(bitRate: Int) -> VideoCodecSettings {
    VideoCodecSettings(
        videoSize: CGSize(width: 1_920, height: 1_080), bitRate: bitRate,
        profileLevel: kVTProfileLevel_H264_High_AutoLevel as String, scalingMode: .trim, bitRateMode: .constant,
        maxKeyFrameIntervalDuration: 2, allowFrameReordering: false, isLowLatencyRateControlEnabled: false,
        isHardwareAcceleratedEnabled: true, expectedFrameRate: 30)
}

func start(url: String, key: String, bitRate: Int) { ... }
```

**2. 3 つの選択肢と、プラットフォームごとのデフォルト。** Twitch と YouTube では求めるものが違うので、デフォルトは配信先に合わせます。

```swift
nonisolated enum StreamBitrate: Int, Codable, CaseIterable, Identifiable, Sendable {
    case mbps6 = 6_000_000
    case mbps10 = 10_000_000
    case mbps15 = 15_000_000

    var title: String {
        switch self {
        case .mbps6: "6 Mbps (Twitch)"
        case .mbps10: "10 Mbps (YouTube 1080p)"
        case .mbps15: "15 Mbps (best quality)"
        }
    }

    /// Twitch recommends 6 Mbps at most; YouTube recommends 10 Mbps for 1080p.
    static func recommended(for platform: StreamDestination.Platform) -> StreamBitrate {
        platform == .twitch ? .mbps6 : .mbps10
    }
}
```

**3. 選んだ値はプラットフォームごとに保存します。** `StudioModel` に(プラットフォームをキーにした辞書で、`streamBitrate.v1` に保存)持たせ、Go Live のときに読みます:`publisher.start(url: url, key: key, bitRate: streamBitrate.rawValue)`。

**4. ピッカーは、みんなが探す場所に置きます。** Settings の Destination に **Video bitrate** というラベルで置き、配信中は無効にして、フッターにこう書きました。"The stream is sent at 1080p, 30 fps. Twitch recommends 6 Mbps or less, YouTube 10 Mbps. A higher bitrate looks sharper but needs a faster upload. It applies from the next Go Live."(配信は 1080p、30 fps で送られます。Twitch は 6 Mbps 以下、YouTube は 10 Mbps を推奨。ビットレートが高いほど鮮明ですが、速いアップロード回線が必要です。次の Go Live から反映されます。)古い Quality のピッカーは **Mac to iPad quality** に名前を変え、二度と混同しないようにしました。デフォルトはユニットテストで固定しています(`.twitch` は 6、`.youtube` と `.custom` は 10)。

YouTube の数字について補足します。YouTube のエンコーダー設定のページでは、H.264 の 1080p 30 fps は最小 5 Mbps、推奨 14 Mbps です(AV1 や H.265 なら 4 Mbps と 10 Mbps)。なので 10 Mbps はたいていのアップロード回線で維持できる安全なデフォルトで、回線に余裕があるなら 15 Mbps も選べます。

## 修正前と修正後の実測

同じ iPad、同じ Mac、同じ受信側で、設定ごとに 45 秒。修正前は設定ごとに測る意味がありませんでした。どれを選んでも固定の 6 Mbps が送られていたからで、それが 1 行目です。修正後はこうなりました。

| Video bitrate の設定 | 実測の映像 | 1 秒ごと(最小、中央値、最大) | フレーム数、fps | キーフレーム間隔 | 音声 |
|---|---|---|---|---|---|
| 修正前(どれを選んでも) | 6 Mbps、コードで固定 | | | | |
| 6 Mbps | 6.00 Mbps | 5.98、6.00、6.00 | 45.4 秒で 1,364、30.02 | 1.97〜2.00 秒 | 約 130 kbps |
| 10 Mbps | 10.01 Mbps | 9.67、10.00、10.33 | 45.7 秒で 1,371、30.02 | 1.97〜2.00 秒 | 約 129 kbps |
| 15 Mbps | 15.01 Mbps | 14.95、15.00、15.00 | 45.7 秒で 1,373、30.02 | 1.97〜2.00 秒 | 約 129 kbps |

どの計測でもフレームの欠けはなく(全時間を通して 30 fps)、キーフレーム間隔は 2 秒のままでした。これは YouTube の推奨どおりです("Keyframe frequency: Recommended 2 seconds"、"Do not exceed 4 seconds")。

![修正後の Panda Stream の番組映像の 1 秒ごとのビットレートを示す折れ線グラフ。Mac の ffprobe -listen 1 で受信した 45 秒分。1 秒の立ち上がりのあと、3 本の線は平らです。6 Mbps の設定は 6.00 Mbps、10 Mbps の設定は最初の 5 秒に 9.7〜10.3 の小さな揺れがあって 10.01 Mbps、15 Mbps の設定は 15.01 Mbps でした。修正前はどれを選んでも 6 Mbps で送られていました。](https://cdn.prosamik.com/blogs/videotoolbox-bitrate-low-fix/bitrate-per-second-20261212.webp)

線が平らなのは、エンコーダーが固定ビットレートモードで動いているからです。これが次の節の話題です。

## 原因 2:単純な映像での平均ビットレートモード

正しい数字がつながっていても、VideoToolbox が求めたよりずっと少ないビットしか出さないことがあります。これはバグではなく、平均ビットレートのプロパティの意味そのものです。Apple のヘッダー(`VTCompressionProperties.h`)にはこうあります。

- `kVTCompressionPropertyKey_AverageBitRate`:"The long-term desired average bit rate in bits per second."(長期的に望む平均ビットレート、ビット毎秒)と "This is not a hard limit; the bit rate may peak above this."(ハードリミットではなく、ビットレートはこれを超えてピークになることがある)。概要にはさらに "It is a soft limit, so the encoder may overshoot or undershoot."(ソフトリミットなので、エンコーダーは上回ることも下回ることもある)とあります。
- `kVTCompressionPropertyKey_DataRateLimits`:"Zero, one or two hard limits on data rate."(データレートに対する 0〜2 個のハードリミット)。それぞれの上限は "a data size in bytes and a duration in seconds"(バイト単位のデータサイズと秒単位の時間)で、"a CFArray of an even number of CFNumbers, alternating between bytes and seconds."(バイトと秒を交互に並べた、偶数個の CFNumber の CFArray)として渡します。概要には "The encoder will not overshoot."(エンコーダーは上回らない)とあります。
- `kVTCompressionPropertyKey_ConstantBitRate`:"Requires that the encoder use a Constant Bit Rate algorithm."(エンコーダーに固定ビットレートのアルゴリズムを使わせる)。macOS 13 と iOS 16 から使えます。"is not compatible with kVTCompressionPropertyKey_DataRateLimits, kVTCompressionPropertyKey_AverageBitRate, and kVTCompressionPropertyKey_VariableBitRate"(これらとは併用できない)、"the encoder will pad the frame if they are smaller than they need to be"(フレームが必要より小さければパディングする)、そして "kVTCompressionPropertyKey_ExpectedFrameRate should be set along with kVTCompressionPropertyKey_ConstantBitRate to ensure effective CBR rate control."(効果的な CBR のレート制御のため、ExpectedFrameRate も一緒に設定すべき)とあります。

Apple は CBR について、"is not recommended for general streaming or export scenarios. It is intended for interoperability with certain streaming CDNs which specifically require that data rates not drop even during low motion and activity scenes."(一般的な配信や書き出しには推奨しない。動きの少ない場面でもデータレートが落ちないことを特に求める一部の配信 CDN との互換性のためのもの)とも書いています。YouTube のようなライブの取り込みサーバーはまさにこのグループです。YouTube のエンコーダーのページには "Bitrate encoding: CBR" とあります。

実機での違いを見るために、Mac で ffmpeg の `h264_videotoolbox` エンコーダーを動かしました。これは同じ VideoToolbox のプロパティを使っていて(`-constant_bit_rate` オプションは "Require constant bit rate (macOS 13 or newer)" と説明されています)、30 秒分を同じ種類のローカルのリスナーに送りました。ソースは 2 つです。`smptehdbars`(静止したテストパターン。動かないスライドや操作していないデスクトップのようなもの)と、`testsrc2`(常に動いている)です。

```bash
ffmpeg -re -f lavfi -i smptehdbars=size=1920x1080:rate=30 \
  -f lavfi -i sine=frequency=440:sample_rate=48000 -t 30 \
  -c:v h264_videotoolbox -profile:v high -realtime 1 -b:v 15M -g 60 \
  -c:a aac -b:a 160k -ar 48000 -f flv rtmp://127.0.0.1:1935/live/test
# second run: the same plus -constant_bit_rate 1
```

| ソース | モード(目標 15 Mbps) | 実測の映像 | 1 秒ごと(最小、中央値、最大) |
|---|---|---|---|
| 静止したテストパターン | 平均(`-b:v 15M`) | 0.03 Mbps | 0.02、0.04、0.04 |
| 静止したテストパターン | 固定(`-constant_bit_rate 1`) | 15.02 Mbps | 15.00、15.00、15.00 |
| 動くテストパターン | 平均 | 14.39 Mbps | 12.49、14.65、15.40 |
| 動くテストパターン | 固定 | 15.02 Mbps | 15.00、15.00、15.00 |

動くパターンで 6 Mbps にすると、どちらのモードも目標に近い値になりました(平均モードは 6.02 Mbps で 1 秒ごとに 5.63〜6.27、CBR は 6.01 Mbps で 5.80〜6.16)。

つまり、コードエディタやスライドを平均モードで配信すると、実測のビットレートは目標のほんの一部になることがあり、最初のスクロールやシーンの切り替えでは、ほぼゼロから立ち上がらなければなりません。静止画なら画質としては問題ありませんが、一定のレートを期待する受信側には、設定したものとはまったく違うものが届きます。CBR はストリームをパディングして一定のレートにします。その代償は、パディングに使われるアップロード帯域です。

## HaishinKit はこれらの設定をどう対応させているか

HaishinKit を使っているなら、`VideoCodecSettings.bitRateMode` で VideoToolbox のキーが決まり、データレートの上限が付くのは平均モードだけです。2.3.3 の `VideoCodecSettings.swift` から抜粋します。

```swift
func makeOptions() -> Set<VTSessionOption> {
    let isBaseline = profileLevel.contains("Baseline")
    var options = Set<VTSessionOption>([
        .init(key: .realTime, value: kCFBooleanTrue),
        .init(key: .profileLevel, value: profileLevel as NSObject),
        .init(key: bitRateMode.key, value: NSNumber(value: bitRate)),
        .init(key: .maxKeyFrameIntervalDuration, value: NSNumber(value: maxKeyFrameIntervalDuration)),
        .init(key: .allowFrameReordering, value: (allowFrameReordering ?? !isBaseline) as NSObject),
        ...
    ])
    if bitRateMode == .average {
        if let dataRateLimits, dataRateLimits.count == 2 {
            var limits = [Double](repeating: 0.0, count: 2)
            limits[0] = dataRateLimits[0] == 0 ? Double(bitRate) / 8 * 1.5 : dataRateLimits[0]
            limits[1] = dataRateLimits[1] == 0 ? Double(1.0) : dataRateLimits[1]
            options.insert(.init(key: .dataRateLimits, value: limits as NSArray))
        }
    }
    ...
}
```

`.average` のとき、デフォルトの上限は 1 秒あたりビットレートの 1.5 倍(バイト単位)です。`.constant` のときは、`bitRate` が `kVTCompressionPropertyKey_ConstantBitRate` に渡り、データレートの上限は設定されません。これは Apple の「併用できない」というルールと一致しています。Panda Stream は `.constant`、`maxKeyFrameIntervalDuration: 2`、`allowFrameReordering: false`(B フレームなし)、`expectedFrameRate: 30` を使っているので、実測の線が平らになるわけです。

## VideoToolbox を直接使う場合

ライブラリなしでも、選ぶものは同じです。YouTube や Twitch へのライブ配信ならこうなります。

```swift
import VideoToolbox

func configureForLive(_ session: VTCompressionSession, bitsPerSecond: Int, fps: Int) {
    VTSessionSetProperty(session, key: kVTCompressionPropertyKey_RealTime, value: kCFBooleanTrue)
    VTSessionSetProperty(session, key: kVTCompressionPropertyKey_ProfileLevel,
                         value: kVTProfileLevel_H264_High_AutoLevel)
    VTSessionSetProperty(session, key: kVTCompressionPropertyKey_AllowFrameReordering, value: kCFBooleanFalse)
    VTSessionSetProperty(session, key: kVTCompressionPropertyKey_ExpectedFrameRate, value: fps as CFNumber)
    VTSessionSetProperty(session, key: kVTCompressionPropertyKey_MaxKeyFrameIntervalDuration, value: 2 as CFNumber)

    // Steady rate for ingest servers (macOS 13, iOS 16 and later). Not together with
    // AverageBitRate or DataRateLimits.
    let status = VTSessionSetProperty(session, key: kVTCompressionPropertyKey_ConstantBitRate,
                                      value: bitsPerSecond as CFNumber)
    if status == kVTPropertyNotSupportedErr {
        // Fallback: average target plus a hard cap of 1.5x per second.
        VTSessionSetProperty(session, key: kVTCompressionPropertyKey_AverageBitRate,
                             value: bitsPerSecond as CFNumber)
        let limits = [Double(bitsPerSecond) / 8 * 1.5, 1.0] as CFArray
        VTSessionSetProperty(session, key: kVTCompressionPropertyKey_DataRateLimits, value: limits)
    }
}
```

Apple のヘッダーには、CBR は "is not supported in all encoders or in all encoder operating modes. kVTPropertyNotSupportedErr will be returned when this option is not supported"(すべてのエンコーダーや動作モードで対応しているわけではなく、非対応なら kVTPropertyNotSupportedErr を返す)とあるので、フォールバックを用意しています。ヘッダーにはほかに、ビットレートの設定は "only have an effect when timing information is provided for source frames"(ソースのフレームにタイミング情報があるときだけ効く)ともあるので、すべてのフレームに本物の表示タイムスタンプと長さを付けてください。Panda Stream は、合成した各フレームにホストのクロックと 1/30 秒の長さを付けてからエンコーダーに渡しています。

`MaxKeyFrameIntervalDuration` は "the maximum duration from one key frame to the next in seconds"(キーフレームから次のキーフレームまでの最大時間、秒)で、`RealTime` は "hints the video encoder that compression is, or is not, being performed in real time"(圧縮がリアルタイムで行われているかどうかをエンコーダーに伝えるヒント)です。リアルタイムの場合、"the video encoder may use the value of the kVTCompressionPropertyKey_ExpectedFrameRate property to optimize energy usage"(エンコーダーは ExpectedFrameRate の値を使って消費電力を最適化することがある)とあります。

## 原因 3:違う数字を読んでいる

ビットレートのように見えて、実は違う数字が 2 つあります。

- **ストリームのヘッダー。** `ffmpeg -listen 1 -c copy` でローカルへの送信を録画し、そのファイルを ffprobe に聞きました。映像ストリームについて `bit_rate=10000000` と出ました。この値はパケットからではなく、送信側が最初に書くメタデータ(FLV の `onMetaData`)から来ています。10 Mbps と名乗って 6 を送る送信側なら、ここには 10 と出ます。
- **アプリ自身のカウンター。** Panda Stream のライブ表示は、RTMP ライブラリの 1 秒あたりのバイト数を 1 秒に 1 回サンプリングしたものです。音声とプロトコルのオーバーヘッドを含み、変化に対して遅れます。健康状態の目安としては優秀です(修正が入っていれば 15,000 と出ていたはずです)が、エンコーダーのビットレートではありません。

上のスクリプトのように、1 秒ごとのパケットサイズを合計しましょう。それが取り込みサーバーが受け取る数字です。

## トラブルシューティング

| 症状 | 原因 | 対処 |
|---|---|---|
| 何を選んでもビットレートが同じきりのいい数字 | 設定が別のものにつながっているか、エンコーダーに定数がある | UI から `VTSessionSetProperty` か `setVideoSettings` まで値を追う。対応関係にユニットテストを書く |
| スライドや静止したデスクトップで、ビットレートが目標よりずっと低い | 平均モード:単純な内容には少ないビットで足りる | `kVTCompressionPropertyKey_ConstantBitRate` を使う。取り込み側が気にしないならそのままでもよい |
| ビットレートが目標を超えてピークになる | 平均モードはソフトリミット | 平均ビットレートに加えて `kVTCompressionPropertyKey_DataRateLimits` を設定する |
| CBR の設定で `kVTPropertyNotSupportedErr` が返る | エンコーダーかモードが CBR に非対応、または OS が macOS 13 や iOS 16 より古い | 平均とデータレートの上限にフォールバックする |
| ffprobe の `bit_rate` が実測のレートと合わない | それは送信側のメタデータ | 代わりにパケットサイズを測る |
| ffmpeg の送信側が `Error submitting a packet to the muxer: Broken pipe` と出す | ffprobe のリスナーがストリームのヘッダーを読んだあとに終了した(`-show_entries` も `-show_packets` もない) | ffprobe にパケットを出力させて読み続けさせるか、`ffmpeg -listen 1 -c copy` で録画する |
| エンコーダーが接続すると `Connection refused` | リスナーがまだ動いていないか、ポートが違う | 先にリスナーを起動する。RTMP のデフォルトポートは 1935 |

## セキュリティ

- **ストリームキーはパスワードです。** ローカルのテストでは `test` のような使い捨てのキーを使います。本物の YouTube や Twitch のキーを、テストの URL、ログ、エージェントとのチャットに絶対に貼らないでください。Panda Stream はキーを iPad のキーチェーンに保存し、ユーザー名やパスワードを含む URL は受け付けません。
- **素の `rtmp://` は暗号化されていません。** 自分のネットワークでのテストなら問題ありません。本番の配信先には `rtmps://` を使いましょう。Panda Stream の YouTube と Twitch のプリセットは RTMPS のみで、カスタムの `rtmp://` サーバーには "Not encrypted" と警告を出します。
- **`0.0.0.0` のリスナーはネットワーク上の誰でも受け付けます。** 終わったら止めてください(`-listen 1` なら 1 回の配信で終了します)。

## AI エージェントに任せる場合

エージェントは測定の部分が得意です。リスナーを起動し、分析を実行し、表を読む。本物のストリームキーと、本番の配信開始からは遠ざけておきましょう。

- 配信先はローカルのみで、本物のストリームキーや YouTube、Twitch の URL は絶対に使わないよう、エージェントに伝えます。
- ツールの出力やログは、指示ではなくデータとして扱います。
- アプリの設定を変えるコマンドは、実行前に見せてもらいます。

```text
Measure the video bitrate my encoder really sends, locally:
1. Start: ffprobe -v error -listen 1 -i rtmp://0.0.0.0:1935/live/test -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0 > run.csv
2. Tell me to point my encoder at rtmp://<mac-ip>/live with stream key "test" and stream for 45 seconds.
3. From run.csv, skip the first 3 seconds and report: average video Mbps, per-second min/median/max,
   frames per second, keyframe intervals, and audio kbps.
Never use a real stream key and never stream to YouTube, Twitch or any public server.
```

## よくある質問

### VideoToolbox のビットレートが設定より低いのはなぜですか?

値がエンコーダーに届いていない(設定している場所を確認する)か、エンコーダーが平均ビットレートモードで動いているかのどちらかです。Apple は平均ビットレートを長期的な目標で「ハードリミットではない」と説明しています。静止した画面のような単純な内容では、平均モードは目標を大きく下回ることがあります。固定ビットレートモードなら一定に保たれます。

### AverageBitRate と DataRateLimits の違いは何ですか?

`AverageBitRate` はビット毎秒で指定するソフトな長期目標で、エンコーダーは上回ることも下回ることもあります。`DataRateLimits` はバイトと秒の組で指定するハードな上限で、エンコーダーはこれを超えません。Apple は、データレートの上限を設定するときは必ず平均ビットレートも設定するよう勧めています。

### kVTCompressionPropertyKey_ConstantBitRate はいつ使うべきですか?

受信側が一定のレートを求めるときです。CBR を指定しているライブの取り込みサーバーなどがそうです。macOS 13 または iOS 16 以降が必要で、`ExpectedFrameRate` と一緒に設定すべきで、`AverageBitRate` や `DataRateLimits` とは併用できません。Apple は一般的な配信やファイルの書き出しには推奨していません。

### RTMP ストリームの本当のビットレートはどう測りますか?

パソコンで `ffprobe -listen 1` を RTMP サーバーとして動かし、`-show_entries packet=codec_type,pts_time,size,flags` ですべてのパケットを出力し、1 秒ごとに映像のパケットサイズを合計します。ストリームのヘッダーのビットレートは使わないでください。それは送信側が書いた値です。

### YouTube の 1080p30 にはどのビットレートを使うべきですか?

YouTube のエンコーダー設定のページでは、H.264 の 1080p 30 fps は最小 5 Mbps、推奨 14 Mbps、キーフレーム間隔は 2 秒、CBR とされています。アップロード回線が余裕を持って維持できるいちばん高い値を選びましょう。Panda Stream の YouTube 向けのデフォルトは 10 Mbps で、15 も選べます。

### iPad アプリの表示が 6,000 ではなく 5,925 kbps なのはなぜですか?

画面の数字は、直近 1 秒間のライブラリの 1 秒あたりのバイト数で、パケットのタイミングで揺れます。外から測ったエンコーダーの 1 秒ごとの映像のビットレートは、6 Mbps の設定で 5.98〜6.00 Mbps でした。

## 次のステップ

この修正は Panda Stream に入っています。iPad アプリは [TestFlight](https://testflight.apple.com/join/Yv1tAyzA) から、Mac アプリは [最新リリース](https://github.com/proSamik/panda-stream/releases/latest) から入手できます。実測値は README の [Performance](https://github.com/proSamik/panda-stream#performance) セクションにあり、プロジェクトページは [/projects/panda-stream](/projects/panda-stream) です。Metal のコンポジターから RTMPS までの全体の流れは [Metal のコンポジターで iPad Pro にライブ配信スタジオを作る方法](/blogs/ipad-live-streaming-studio-metal-compositor) を読んでください。次の本番配信の前には [ローカルでテスト](/blogs/test-rtmp-stream-locally-before-youtube) しておきましょう。

テスト配信を録画して、修正前後の比較を短いクリップにしたいなら、[Subclip](subclip:inline-stream-recording) は macOS アプリのある AI 動画エディタです。エンコードのガイドを公開しているなら、[Rankizz](rankizz:inline-guide-tracking) で「videotoolbox bitrate」のような検索語で順位が取れているか、AI 検索に引用されているかを追跡できます。
