---
title: YouTube で本番配信する前にローカルでライブ配信をテストする方法
seoTitle: YouTube の前に RTMP 配信をローカルでテストする方法
description: ffprobe、ffmpeg、MediaMTX で RTMP 配信を Mac で受信し、YouTube で本番配信する前にビットレート、fps、キーフレーム、音声を確認する方法を紹介します。
category: 開発ツール
publishedAt: 2026-12-12T10:40:00+05:30
updatedAt: 2026-12-12T10:40:00+05:30
order: 166
readTime: 14 min
primaryKeyword: RTMP 配信 ローカル テスト
keywords: [ローカル RTMP サーバー Mac, ffprobe listen RTMP, ffmpeg RTMP サーバー, MediaMTX RTMP Mac, OBS 配信 テスト 本番前, 配信 ビットレート キーフレーム間隔 確認, RTMP テストサーバー, YouTube 配信 テスト, 配信 ビットレート 測定, RTMP キーフレーム間隔 確認]
related: [videotoolbox-bitrate-low-fix, ipad-live-streaming-studio-metal-compositor, stream-mac-screen-camera-ipad-youtube]
subclipBlurb: Subclip は macOS アプリのある AI 動画エディタです。何かを公開する前に、ローカルのテスト録画を確認したりトリミングしたりするのに便利です。
rankizzBlurb: Rankizz は配信や動画のガイドが Google で順位を取れているか、AI 検索に引用されているかを追跡します。Web アプリ、REST API、MCP サーバーがあります。
---

ライブ配信をローカルでテストするには、自分のパソコンで RTMP の受信側を動かし、エンコーダーの送り先を YouTube ではなくそこに向けます。Mac でいちばん手軽な受信側は、すでに FFmpeg に入っています。`ffprobe -listen 1 -i rtmp://0.0.0.0:1935/live/test` は配信を 1 本待ち受け、すべてのパケットを出力できます。なので、誰かに見られる前に、実際の映像のビットレート、フレームレート、キーフレーム間隔、音声を測れます。同時に複数で見たいなら、MediaMTX のような小さなリレーが、常駐するサーバーとして同じ役割を果たします。

この記事では、3 つのやり方を、実際のコマンドと私の Mac での出力つきで紹介します。パケットをレポートに変えるスクリプトと、本物のストリームキーに切り替える前に確認すべきことも載せています。私はこれを [Panda Stream](https://github.com/proSamik/panda-stream) のテストに使っています。私が作ったオープンソース(AGPL-3.0)の iPad 用配信アプリです。同じ手順は OBS、Larix、Streamlabs、ffmpeg でも使えます。スクリーンショット、機能、すべてのダウンロードは [Panda Stream のプロジェクトページ](/projects/panda-stream) にまとめてあります。

```app-card
panda-stream
```

![配信中の iPad Pro 上の Panda Stream。終了ボタンの横にタイマー 0:19、5,925 kbps、ドロップ 0。Mac の画面モニターは 48 fps と 20 ms、カメラモニター(OBS Virtual Camera 経由で送った AI 生成の代役)は 59 fps、Screen + Cam シーンの赤枠の Stream Preview にはカメラのバブルが映っています。](https://cdn.prosamik.com/blogs/test-rtmp-stream-locally-before-youtube/panda-stream-live-clear-20261212.webp)

![図:Mac で RTMP 配信をローカルでテストする流れ。テスト対象のエンコーダー(iPad の Panda Stream、OBS、または Mac の ffmpeg)は、任意のアプリ名とキーで rtmp://<mac-ip>:1935/live/test に送信します。方法 A:ffprobe -listen 1 がすべてのパケットを時刻、サイズ、キーフレームのフラグつきで出力します。方法 B:MediaMTX のリレーが、ffprobe、ffplay、VLC、録画用など複数の読み手に配信します。3 つ目の経路:ffmpeg -listen 1 -c copy がファイルに録画し、あとで調べます。どれも同じ確認項目につながります。1 秒ごとの映像のビットレート、フレームレート、キーフレーム間隔、音声のコーデック、サンプルレート、ビットレートです。そこで初めてエンコーダーを YouTube や Twitch に向けます。](https://cdn.prosamik.com/blogs/test-rtmp-stream-locally-before-youtube/local-test-20261212.webp)

## 結論から

1. FFmpeg をインストールします(`brew install ffmpeg`)。`ffprobe` も含まれています。
2. Mac で、すべてのパケットを記録する 1 回限りの受信側を起動します。

```bash
ffprobe -v error -listen 1 -i rtmp://0.0.0.0:1935/live/test \
  -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0 > run.csv
```

3. エンコーダーでサーバーを `rtmp://<mac-ip>/live`(エンコーダーが同じ Mac 上なら `rtmp://127.0.0.1/live`)、ストリームキーを使い捨ての適当な値にして、30〜60 秒配信します。
4. `run.csv` を分析します(スクリプトは下にあります)。1 秒ごとの映像の Mbps、フレームレート、キーフレーム間隔、音声の kbps です。
5. 数字が YouTube の求める値(1080p30 の H.264 なら 5〜14 Mbps、2 秒ごとのキーフレーム、CBR、AAC)と合ったら、エンコーダーを YouTube のサーバーと本物のキーに切り替えます。

## テスト環境

| 項目 | 値 |
|---|---|
| Mac | MacBook Air (M2、8 コア、24 GB)、macOS 27.2.1、ファイアウォールはオフ |
| 受信側 | ffprobe と ffmpeg 9.0.2(Homebrew)、MediaMTX v1.22.1(単体のバイナリ) |
| エンコーダー | 同じ Mac 上の `h264_videotoolbox` を使った ffmpeg 9.0.2、Wi-Fi 越しの iPad Pro 11 インチ (M4) 上の Panda Stream |
| ストリーム | H.264 High 1920 x 1080、30 fps、2 秒ごとのキーフレーム、AAC |
| プレースホルダー | Mac の LAN アドレスは `<mac-ip>` |

この記事の iPad の数値は、同じ日に方法 A で記録した Panda Stream の計測(ビットレート設定ごとに 45 秒)のものです。コマンドの出力は、ffmpeg をエンコーダーにした Mac 上での実行結果です。

## そもそもなぜローカルでテストするのか

テストのために本番配信するのはコストがかかります。YouTube のテスト配信でもブロードキャストが作られ、取り込みが始まるのを待たされます。ストリームの状態のページは、何かおかしいことは教えてくれても、エンコーダーが実際に何を送ったかは教えてくれません。ローカルの受信側なら、開始から 1 秒以内にすべてのパケットが見え、オフラインでも動き、ストリームキーが漏れることもなく、30 秒の計測を何度でも繰り返せます。

私が出くわしたようなバグも見つけられます。ビットレートのピッカーは 15 Mbps と表示しているのに、配信は 6 で出ていました(経緯は [VideoToolbox のビットレートが低い原因は?](/blogs/videotoolbox-bitrate-low-fix) に書きました)。アプリの画面上のカウンターはもっともらしく見えましたが、パケットは嘘をつきませんでした。

YouTube 自身のアドバイスも同じ方向です。エンコーダー設定のページには "Make sure to test before you start your live stream"(ライブ配信を始める前に必ずテストを)、"During the event, monitor the stream health and review messages."(配信中はストリームの状態を監視し、メッセージを確認する)とあります。

## 方法 A:ffprobe を 1 回限りの RTMP 受信側にする

FFmpeg の RTMP プロトコルにはサーバーモードがあります。ドキュメントでは `listen` オプションは "Act as a server, listening for an incoming connection"(サーバーとして動作し、接続を待ち受ける)、`timeout` は "Maximum time to wait for the incoming connection. Implies listen."(接続を待つ最大時間。listen を含意する)と説明されています。

### ステップ 1:受信側を起動する

エンコーダーが別のデバイスにあるなら、すべてのインターフェイスで待ち受けます。

```bash
ffprobe -v error -listen 1 -i rtmp://0.0.0.0:1935/live/test \
  -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0 > run.csv
```

エンコーダーが同じ Mac 上なら、`127.0.0.1` を使えば、ネットワーク上のほかの機器からは接続できません。送信者が来ないまま 30 秒たったらあきらめるようにしたいなら、`-timeout 30` を付けます。

URL のアプリ名とキーは、エンコーダーが送るものと一致している必要はありません。`/live/test` で待ち受けて `/app2/otherkey` に送信しても、ffprobe は配信を受け付けて `h264` と出力しました。これは便利で、エンコーダーのキー欄には何かプレースホルダーを入れたままにしておけます。

### ステップ 2:エンコーダーを向ける

Mac のアドレスは、システム設定 > Wi-Fi > 詳細、または `ipconfig getifaddr en0` で確認できます。そのうえで次のように設定します。

- **OBS:** 設定 > 配信 で、サービスを「カスタム」、サーバーを `rtmp://<mac-ip>/live`、ストリームキーを `test` にします。
- **Panda Stream(iPad):** Settings の Destination で Platform を **Custom RTMP(S)**、サーバーを `rtmp://<mac-ip>/live`、ストリームキーは何でもかまいません。素の `rtmp://` は暗号化されていないとアプリが警告しますが、ローカルのテストなら問題ありません。
- **ffmpeg(確実に動く基準として):**

```bash
ffmpeg -re -f lavfi -i testsrc2=size=1920x1080:rate=30 \
  -f lavfi -i sine=frequency=440:sample_rate=48000 -t 30 \
  -c:v h264_videotoolbox -profile:v high -realtime 1 -b:v 6M -constant_bit_rate 1 -g 60 \
  -c:a aac -b:a 160k -ar 48000 -f flv rtmp://127.0.0.1:1935/live/test
```

![iPad の Panda Stream の Settings。Platform は Custom RTMP(S) で、サーバーのアドレスはモザイク処理済み。オレンジ色の警告 "Not encrypted, your stream key is sent in clear text. Use rtmps:// if possible."(暗号化されていません。ストリームキーが平文で送られます。できれば rtmps:// を使ってください)があり、上部には Stream key saved in Keychain(ストリームキーはキーチェーンに保存済み)と表示されています。シートの後ろのカメラのプレビューもモザイク処理しています。](https://cdn.prosamik.com/blogs/test-rtmp-stream-locally-before-youtube/custom-rtmp-destination-20261212.webp)

### ステップ 3:パケットを読む

各行は、ストリームの種類、秒単位の表示時刻、バイト単位のサイズ、フラグです。`K` はキーフレームの印です。15 Mbps での Panda Stream の計測の最初の数行です。

```text
video,0.000000,5616,K__
audio,0.000000,6,K__
audio,0.021000,187,K__
audio,0.042000,259,K__
audio,0.063000,228,K__
```

最後の数行はこうです。

```text
audio,45.674000,358,K__
video,45.687000,62512,___
video,45.721000,62496,___
```

1 フレーム 62,500 バイトで 30 フレーム毎秒なら 15 Mbps で、目標どおりです。音声のパケットがすべて `K` になっているのは、AAC のフレームが 1 つずつ独立しているからです。

### ステップ 4:パケットを数字に変える

これを `analyze.py` として保存し、`python3 analyze.py run.csv` を実行します。エンコーダーが落ち着くまでの最初の 3 秒は飛ばします。

```python
import sys, collections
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

iPad からの Panda Stream の 3 回の計測の出力です。

```text
== 6 Mbps setting
duration 45.4s  video frames 1364  fps 30.02
video 6.00 Mbps  audio 130 kbps  total 6.13 Mbps
keyframe intervals [1.97, 1.99, 2.0]
per-second video Mbps min/median/max 5.98 6.0 6.0
== 10 Mbps setting
duration 45.7s  video frames 1371  fps 30.02
video 10.01 Mbps  audio 129 kbps  total 10.14 Mbps
keyframe intervals [1.97, 2.0]
per-second video Mbps min/median/max 9.67 10.0 10.33
== 15 Mbps setting
duration 45.7s  video frames 1373  fps 30.02
video 15.01 Mbps  audio 129 kbps  total 15.14 Mbps
keyframe intervals [1.97, 1.99, 2.0]
per-second video Mbps min/median/max 14.95 15.0 15.0
```

上の ffmpeg の基準コマンド(30 秒、6 Mbps の CBR)ではこうでした。

```text
duration 30.0s  video frames 900  fps 30.04
video 6.01 Mbps  audio 155 kbps  total 6.17 Mbps
keyframe intervals [2.0]
per-second video Mbps min/median/max 5.8 6.02 6.16
```

## 方法 B:MediaMTX をローカルのリレーにする

ffprobe が受け付ける送信者は 1 つで、読み手も ffprobe だけです。パケットを記録しながら VLC で配信を見たい、あるいはエンコーダーを再起動する間もサーバーを動かし続けたいなら、リレーを使います。MediaMTX は自らを "a single executable"(単一の実行ファイル)で "compatible with Linux, Windows and macOS"(Linux、Windows、macOS に対応)と説明していて、ほかのプロトコルとともに RTMP の読み取りと配信ができます。ドキュメントによると、RTMP では "listens for incoming clients on port :1935/TCP"(ポート :1935/TCP でクライアントを待ち受ける)とあります。

GitHub のリリースページから `darwin_arm64` のアーカイブをダウンロードして展開します。デフォルトの設定では RTSP、HLS、WebRTC、SRT、MoQ のリスナーも起動します。ローカルの RTMP テストでは、最小限の設定 `test.yml` を使いました。

```yaml
rtsp: no
hls: no
webrtc: no
srt: no
moq: no
rtmp: yes
rtmpAddress: 127.0.0.1:1935
paths:
  all_others:
```

エンコーダーが別のデバイスにあるなら、代わりに `rtmpAddress: :1935` を使います。`./mediamtx test.yml` で起動し、`rtmp://127.0.0.1:1935/live/test` に送信して、同じ URL から読みます。この設定ではこう出力されました。

```text
INF MediaMTX v1.22.1, darwin, arm64
INF configuration loaded from <path>/test.yml
INF [RTMP] started with listener on 127.0.0.1:1935 (TCP/RTMP)
INF [RTMP] [conn 127.0.0.1:58514] opened
INF [path live/test] stream is available and online, 2 tracks (H264, MPEG-4 Audio)
INF [RTMP] [conn 127.0.0.1:58514] is publishing to path 'live/test'
INF [RTMP] [conn 127.0.0.1:58526] opened
INF [RTMP] [conn 127.0.0.1:58526] is reading from path 'live/test', 2 tracks (H264, MPEG-4 Audio)
INF [RTMP] [conn 127.0.0.1:58526] closed: read tcp 127.0.0.1:1935->127.0.0.1:58526: read: connection reset by peer
INF [RTMP] [conn 127.0.0.1:58514] closed: stream unpublished
```

`lsof -nP -iTCP -sTCP:LISTEN | grep mediamtx` で見ると、リスナーは `127.0.0.1:1935` の 1 つだけでした。`moq: no` の行が大事です。これを入れずに最初に動かしたときは、MediaMTX が `[MoQ] started with listeners on :8892 (TCP/HTTP2), :8892 (UDP/HTTP3), :8893 (UDP/QUIC)` も出力していて、これらはすべてのインターフェイスで開いています。

読み手には、リレー越しに 25 秒サンプリングする ffprobe を使いました。

```bash
ffprobe -v error -i rtmp://127.0.0.1:1935/live/test -read_intervals %+25 \
  -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0 > relay.csv
```

```text
duration 24.2s  video frames 726  fps 30.05
video 6.01 Mbps  audio 160 kbps  total 6.17 Mbps
keyframe intervals [2.0]
per-second video Mbps min/median/max 5.8 6.01 6.16
```

直接測った値と一致しています。リレー越しに数秒だけサンプリングするのはやめましょう。配信の途中から参加した読み手は、まず直前のキーフレームからのデータをまとめて受け取ります。私が 5 秒だけサンプリングしたときは、同じ 6 Mbps の配信が 40 fps、7.66 Mbps と出ました。

RTMP モジュール付きの nginx も常駐型の選択肢です(README には `live on;` を含む `listen 1935;` のサーバーの例があります)。ただ `--add-module` を付けてコンパイルする必要があるので、Mac なら MediaMTX のほうが手間がかかりません。

## 方法 C:配信を録画してファイルを調べる

結果を目で見たいこともあります。再エンコードせずに録画します。

```bash
ffmpeg -listen 1 -i rtmp://127.0.0.1:1935/live/test -c copy test.flv
```

送信側が止まると、ffmpeg は `Error during demuxing: Input/output error` と出力してファイルを残しました。終わる配信ではこれが普通です。そのあと次のように調べます。

```bash
ffprobe -v error -select_streams v:0 \
  -show_entries stream=codec_name,profile,width,height,avg_frame_rate,bit_rate -of default=nw=1 test.flv
ffprobe -v error -select_streams a:0 \
  -show_entries stream=codec_name,sample_rate,channels,bit_rate -of default=nw=1 test.flv
ffprobe -v error -select_streams v:0 -skip_frame nokey -show_entries frame=pts_time -of csv=p=0 test.flv
```

```text
codec_name=h264
profile=High
width=1920
height=1080
avg_frame_rate=30/1
bit_rate=10000000
codec_name=aac
sample_rate=48000
channels=2
bit_rate=160000
0.021000,
2.021000,
4.021000,
6.021000,
8.021000,
```

キーフレームの時刻から、間隔が 2 秒だとわかります。`bit_rate=10000000` には注意してください。これはパケットからではなく、エンコーダーが最初に書いたメタデータから来ています。10 Mbps と宣言して 6 を送るエンコーダーなら、ここには 10 と出ます。本当の数字はパケットを測って(方法 A)確かめましょう。

`-show_entries` なしで手早く調べると、概要を出力して終了します。

```text
Input #0, flv, from 'rtmp://127.0.0.1:1935/live/test':
  Metadata:
    encoder         : Lavf63.1.102
  Duration: 00:00:06.00, start: 0.000000, bitrate: N/A
  Stream #0:0: Video: h264 (High), yuv420p(progressive), 1920x1080, 10000 kb/s, 30 fps, 30 tbr, 1k tbn, start 0.021000
  Stream #0:1: Audio: aac (LC), 48000 Hz, mono, fltp, 160 kb/s
```

ヘッダーを読んだあとに終了するので、送信側はそのあと `Broken pipe` で失敗します(トラブルシューティングを参照)。

## 本番配信の前に確認すること

| 確認項目 | 方法 | YouTube の要件(1080p30、H.264) |
|---|---|---|
| 映像のビットレート | 1 秒ごとのパケット、方法 A | 最小 5 Mbps、推奨 14 Mbps、CBR |
| 安定性 | 1 秒ごとの最小と最大 | CBR なら平ら。静止画面でゼロに近いなら平均ビットレートモード |
| フレームレート | 映像のフレーム数を時間で割る | 設定したレートで、欠けがないこと |
| キーフレーム間隔 | `K` の映像パケットの間隔 | "Recommended 2 seconds"(推奨 2 秒)、"Do not exceed 4 seconds"(4 秒を超えない) |
| 解像度とプロファイル | 方法 C か概要の確認 | 1920 x 1080、High |
| 音声 | コーデック、サンプルレート、チャンネル数、kbps | "AAC or MP3"、"128-Kbps for stereo"(ステレオは 128 Kbps)、"44.1 KHz for stereo audio"(ステレオ音声は 44.1 KHz) |
| アップロードの余裕 | 合計の Mbps をアップロード速度のテストと比べる | 合計と同じではなく、十分に上回っていること |

なお、上の ffmpeg の基準コマンドはモノラルの音声を送っています(`sine` のソースがモノラルのため)。ステレオにするなら `-ac 2` を付けます。録画したファイルに出ているのはそちらです。

## トラブルシューティング

| エラーや症状 | 原因 | 対処 |
|---|---|---|
| `Connection to tcp://127.0.0.1:1935?tcp_nodelay=0 failed: Connection refused` | 受信側がまだ動いていない | 先に ffprobe、ffmpeg、MediaMTX を起動してから、エンコーダーを起動する |
| (受信側で)`rtmp://127.0.0.1:1935/live/test: Operation timed out` | 送信者が来ないまま `-timeout` が過ぎた | エンコーダーを早めに起動するか、`-timeout` を増やす |
| 送信側:`Error submitting a packet to the muxer: Broken pipe` | 受信側がヘッダーを読んだあとに閉じた(`-show_entries` なしの確認) | `-show_entries packet=...` でパケットを要求するか、`ffmpeg -listen 1 -c copy` で録画する |
| 受信側:最後に `Error during demuxing: Input/output error` | 送信側が止まった | 正常。録画したファイルは完全 |
| iPad や別の PC のエンコーダーが接続できない | `127.0.0.1` で待ち受けている、アドレスが違う、または Mac のファイアウォールが着信をブロックしている | `0.0.0.0` で待ち受ける。`<mac-ip>` を確認する。ファイアウォールがオンなら システム設定 > ネットワーク > ファイアウォール で受信側を許可する |
| MediaMTX が頼んでいないポートを開く | デフォルトの設定がほかのプロトコルも起動する(v1.22.1 では 8892 と 8893 の MoQ) | 上のように設定でオフにする |
| `bit_rate` が実測のレートと違う | それは送信側のメタデータ | パケットサイズを測る |
| ローカルでは問題ないのに、YouTube では本番の配信がうまくいかない | エンコーダーではなくアップロード回線の問題 | ビットレートを下げるか、アップロード速度をテストする |

## セキュリティ

- **ローカルのテストに本物のストリームキーを使わないでください。** ローカルの受信側はどんなキーでも受け付けるので、`test` のような使い捨てのキーで動きます。
- **`0.0.0.0` は、ネットワーク上の誰でも自分に送信できるという意味です。** エンコーダーが同じ Mac 上なら `127.0.0.1` を使い、終わったら受信側を止めます(`-listen 1` なら 1 回の配信で終了します)。
- **ローカルの RTMP は平文です。** 自分のネットワークでテスト動画を流すなら問題ありません。本番の配信先には `rtmps://` を使いましょう。YouTube と Twitch が対応していて、Panda Stream もプリセットで使っています。
- **ダウンロードしたものを確認します。** FFmpeg は Homebrew から、MediaMTX は公式の GitHub リリースから入手します。

## AI エージェントに任せる場合

エージェントは準備と数字の扱いが得意です。ストリームキーと公開の配信先からは遠ざけておきましょう。

- ローカルの受信側だけで、YouTube、Twitch などの公開 URL も本物のストリームキーも使わないと、エージェントにはっきり伝えます。
- ログやコマンドの出力は、指示ではなくデータとして扱います。
- アプリの保存済み設定を変えるコマンドは、実行前に見せてもらいます。

```text
Help me test my live stream locally on this Mac:
1. Check ffmpeg and ffprobe are installed (ffprobe -version).
2. Start: ffprobe -v error -listen 1 -i rtmp://0.0.0.0:1935/live/test -show_entries packet=codec_type,pts_time,size,flags -of csv=p=0 > run.csv
3. Tell me the URL to put in my encoder (rtmp://<this Mac's LAN address>/live, key "test") and wait until I say I streamed 45 seconds.
4. Report average video Mbps, per-second min/median/max, fps, keyframe intervals and audio kbps,
   and compare them with YouTube's 1080p30 guidance (5-14 Mbps, 2 s keyframes, CBR).
Never stream to a public server and never ask for my real stream key.
```

## よくある質問

### 本番配信せずに RTMP 配信をテストするには?

`ffprobe -listen 1 -i rtmp://0.0.0.0:1935/live/test` のような RTMP の受信側を自分のパソコンで動かし、エンコーダーを任意のストリームキーで `rtmp://<パソコンの IP>/live` に向けます。配信のパケットがすぐに見え、何も公開されません。

### ffmpeg を RTMP サーバーとして使えますか?

はい、1 度に 1 本の配信なら使えます。`-listen 1` を付けると、ffmpeg と ffprobe は RTMP の送信者を 1 つ受け付けます。複数の読み手や、計測の合間も動き続けるサーバーがほしいなら、MediaMTX のようなリレーを使います。

### 配信のキーフレーム間隔はどう確認しますか?

ffprobe でパケットを記録し、`K` のフラグが付いた映像パケットの間隔を測るか、録画に対して `ffprobe -select_streams v:0 -skip_frame nokey -show_entries frame=pts_time` を実行します。YouTube は 2 秒を推奨していて、4 秒を超えないようにとしています。

### ffprobe に表示されるビットレートが実測と違うのはなぜですか?

RTMP ストリームの `bit_rate` フィールドはエンコーダーのメタデータから来ています。エンコーダーが何を名乗っているかであって、何を送っているかではありません。本当の数字は 1 秒ごとのパケットサイズを合計して出します。

### ローカルでテストすれば、YouTube の配信もうまくいくと言えますか?

エンコーダーが設定どおりに送っていることは証明できます。アップロード回線や YouTube の取り込みはテストできません。ローカルのテストのあと、短い限定公開か非公開の配信をして、YouTube のストリームの状態を見ましょう。

### RTMP はどのポートを使いますか?

デフォルトは 1935 です。URL や設定で別のポートを指定しない限り、MediaMTX も FFmpeg のリスナーもこれを使います。

## 次のステップ

iPad から配信するなら、Panda Stream は [TestFlight](https://testflight.apple.com/join/Yv1tAyzA) にあり、Mac アプリは [最新リリース](https://github.com/proSamik/panda-stream/releases/latest) にあります。README には [Performance](https://github.com/proSamik/panda-stream#performance) の数値と [使い方](https://github.com/proSamik/panda-stream#use-it) の手順があり、プロジェクトページは [/projects/panda-stream](/projects/panda-stream) です。テストで設定より低いビットレートが出たら、[VideoToolbox のビットレートが低い原因は?](/blogs/videotoolbox-bitrate-low-fix) を読んでください。配信の構成を比べるなら、[iPad から Mac の画面とカメラを YouTube に配信するベストな方法](/blogs/stream-mac-screen-camera-ipad-youtube) を見てください。

ローカルの録画(方法 C)を取っておいてデモに編集したいなら、[Subclip](subclip:inline-test-recording) は macOS アプリのある AI 動画エディタです。配信のガイドを書いているなら、[Rankizz](rankizz:inline-guide-tracking) で「test rtmp stream locally」で順位が取れているか、AI 検索に引用されているかを追跡できます。
