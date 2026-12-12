---
title: AI エージェントで Mac と iPhone や Android の間でファイルを送る方法(MCP)
seoTitle: AI エージェントで iPhone や Android にファイルを送る方法(MCP)
description: Claude Code、Codex、Cursor から、MCP サーバー経由で Mac から iPhone、iPad、Android にファイルを送り、受け取ったファイルを確認する方法を実測値つきで紹介します。
category: MCP サーバー
publishedAt: 2026-12-12T12:30:00+05:30
updatedAt: 2026-12-12T12:30:00+05:30
order: 175
readTime: 14 min
primaryKeyword: MCP iPhone ファイル送信
keywords: [MCP iPhone ファイル送信, AI エージェント Android ファイル転送, Claude Code iPhone ファイル送信, AI エージェント Android ファイル送信, MCP ファイル転送 Mac iPhone, Codex スマホ ファイル送信, AI エージェント スマホ ファイル取得, Mac ターミナル iPad ファイル送信, Mirror Howl MCP ファイル, list_received_files]
related: [best-ways-transfer-files-android-to-mac-wireless, what-is-mobile-mcp-server, add-mcp-server-cursor-claude-code-codex-vscode, ai-agent-test-app-real-iphone-android]
subclipBlurb: Subclip は macOS アプリと MCP ツールを備えた AI 動画エディタです。エージェントがスマホから取り出したスクリーンショットや録画を、短いデモ動画にできます。
rankizzBlurb: Rankizz は開発者向けのガイドが Google で順位を取れているか、AI 検索に引用されているかを追跡します。Web アプリ、REST API、MCP サーバーがあります。
---

Claude Code、Codex、Cursor などの AI エージェントは、ファイル用のツールを持つ MCP サーバーがあれば、Mac から iPhone、iPad、Android スマホにファイルを送り、デバイスから送り返されたファイルを見つけることができます。この記事では [Mirror Howl](https://github.com/proSamik/mirror-howl)([プロジェクトページ](/projects/mirror-howl))に内蔵したサーバーを使います。ツールは 2 つで、`send_file_to_ipad`(Mac からペアリング済みの任意のデバイスへ)と `list_received_files`(デバイスから Mac に届いたもの)です。通信はローカルネットワーク内だけで、クラウドもアカウントもいりません。

Mirror Howl は私が作ったオープンソース(AGPL-3.0)のアプリです。Mac からスマホやタブレットをミラーリングして操作するために作り、ファイル共有はそこから育ちました。以下はすべて、今日自分のデバイスで実行したものです。MCP サーバーを通したエージェント方式のテストを、本物の JSON の応答、時間、チェックサムつきで載せ、同じ日に測ったデバイス間の数値も載せています。

```app-card
mirror-howl
```

![横向きの iPad Pro 上の Mirror Howl アプリ。上部にペアリング済みの Mac(名前はモザイク処理)があり、Paired, connected と表示され、Forget ボタンがあります。Screen には Stop Sharing、Camera には Send camera to the Mac のスイッチ(オフ)と Front と Back。Files のセクションが開いていて、Send to(Mac、モザイク処理)、Send Files と Photos のボタン、Save received photos and videos to Photos のスイッチ、ステータス行 Received mh-agent-test-1MB 2.bin、そしてエージェントが Mac から送った 3 つのファイル mh-agent-test-1MB 2.bin、mh-agent-test-20MB.bin、mh-agent-test-1MB.bin が並んでいます。](https://cdn.prosamik.com/blogs/send-files-mac-iphone-android-ai-agent-mcp/ipad-mirror-howl-files-received-20261212.webp)

## 結論から

- **インストールとペアリング:** [最新リリース](https://github.com/proSamik/mirror-howl/releases/latest) から Mirror Howl の Mac アプリとデバイス用アプリ(iPhone と iPad は TestFlight か IPA、Android は APK)を入れ、6 桁のコードでペアリングします。[Install](https://github.com/proSamik/mirror-howl#install) を参照してください。
- **エージェントをつなぐ:** Mirror Howl の Settings の Agent に、Claude Code、Codex、Claude Desktop、Cursor、VS Code 用の **Connect** ボタンがあります([Connect an agent](https://github.com/proSamik/mirror-howl#8-connect-an-agent))。サーバーは `http://127.0.0.1:48300/mcp` で、Bearer トークン付きで動きます。
- **Mac からデバイスへ:** エージェントが `send_file_to_ipad` を、Mac 上の `path`(最大 2 GB)か、小さな生成ファイルなら `name` と `content_base64`(最大 20 MB)を付けて呼びます。名前に反して、iPhone と Android でも使えます。複数のデバイスがつながっているときは、`list_devices` で得た `device_id` を渡します。
- **デバイスから Mac へ:** デバイスで **共有 > Mirror Howl**、またはアプリの Files と Photos を使います。エージェントは `list_received_files` を呼んで、`~/Downloads/Mirror Howl` に何が届いたかを送り主とともに確認します。
- **ファイルの保存先:** iPhone と iPad は、ファイル App の このiPhone内 または このiPad内 > Mirror Howl > Received。Android はダウンロード > Mirror Howl。Mac は `~/Downloads/Mirror Howl` です。
- **今日の実測:** 20 MiB で、Mac から iPad が 1.65 秒、Mac から realme が 10.4 秒、realme から Mac が約 11.8 秒。すべて SHA-256 のチェックサムが一致しました。

![図:AI エージェントが Mirror Howl の MCP サーバーでファイルを動かす仕組み。AI エージェント(Claude Code、Codex、Cursor、VS Code)は、Mirror Howl の Mac アプリの 127.0.0.1:48300/mcp にある MCP サーバーの send_file_to_ipad と list_received_files を、Bearer トークン付きで呼びます。Mac アプリは iPhone や iPad とはピアツーピアの Wi-Fi で通信し、ファイルはファイル App の このiPad内 > Mirror Howl > Received に保存されます。Android スマホとは自宅の Wi-Fi で通信し、ファイルはダウンロード > Mirror Howl とアプリの Received の一覧に保存されます。デバイスから送られたファイルは Mac の ~/Downloads/Mirror Howl に保存されます。20 MiB のランダムなデータで MCP サーバー経由で測定し、チェックサムは一致:Mac から iPad 1.65 秒、Mac から realme 10.4 秒、realme から Mac 約 11.8 秒。](https://cdn.prosamik.com/blogs/send-files-mac-iphone-android-ai-agent-mcp/agent-mcp-file-tools-diagram-20261212.webp)

## テスト環境

| 項目 | 値 |
|---|---|
| Mac | MacBook Air (Mac14,2)、macOS 27.2.1 |
| iPad | iPad Pro 11 インチ (M4)、iPadOS 27.2.1、Mirror Howl を開いて画面共有中 |
| Android | realme narzo N53 (RMX3761)、Android 15、2.4 GHz の Wi-Fi |
| Mirror Howl | Mac アプリ 0.4.0、Android アプリ 0.4.0(versionCode 4)、MCP サーバー `mirror-howl` 0.4.0 |
| エージェントのクライアント | Claude Code 2.1.346(Connect ボタンで接続)と、各呼び出しの時間を測るために同じ JSON-RPC を POST する短い Python スクリプト |
| テスト用ファイル | `/dev/urandom` から作った 1 MiB と 20 MiB、27 バイトのテキストメモ。終わったあと Mac、iPad、スマホからすべて削除 |
| プレースホルダー | `<token>`、`<device-id>`、`<user>`、`<phone-ip>`、`<port>` |

時間は、クライアント側で測った MCP リクエスト 1 回分の実時間です。デバイス間の数値は、同じ日の早い時間に 50 MB のファイルで別に測ったものです。

## ファイル用ツールがやること

Mirror Howl の MCP サーバーには今 31 個のツールがあります(`tools/list` は 17 ms で返しました)。そのうち 2 つがファイル用です。サーバー自身の説明を `tools/list` からそのまま載せます。

```json
{
  "name": "send_file_to_ipad",
  "description": "Send a file to the device's Mirror Howl app; it is saved in Files, On My iPhone or On My iPad, Mirror Howl, Received. Give a path the Mac app can read, or name plus content_base64 for small files. The Mac opens the app if it is not connected. Max 2 GB.",
  "inputSchema": {
    "properties": {
      "content_base64": { "type": "string", "description": "File bytes, base64. For small files (up to 20 MB)." },
      "device_id": { "type": "string", "description": "Device id from list_devices. Optional when one device is connected." },
      "name": { "type": "string", "description": "File name when sending content_base64" },
      "path": { "type": "string", "description": "Path of the file on this Mac" }
    }
  }
}
```

```json
{
  "name": "list_received_files",
  "description": "Files the device sent to this Mac (saved in ~/Downloads/Mirror Howl), newest first.",
  "inputSchema": { "properties": {} }
}
```

完全なリファレンスは [docs/mcp-tools.md](https://github.com/proSamik/mirror-howl/blob/main/docs/mcp-tools.md#tools) です。エージェントにとって大事な点をいくつか挙げます。

- `send_file_to_ipad` は「iPhone でも動く」("works for iPhone too")とあり、実際には Android でも動きます。`path` は Mac アプリが読める場所である必要があります。
- `list_received_files` は `device_id` を取りません。すべてのデバイスからのファイルを新しい順に一覧にし、わかる場合は `from`(デバイス名)と `deviceId` も付けます。
- デバイスで **共有 > Mirror Howl**(写真、ファイル、任意のアプリ)から人が共有したファイルは、共有拡張の独自の接続で届き、ほかのものと同じく `list_received_files` に表示されます。
- 「スマホからファイルを引き出す」ツールはありません。デバイスからファイルを取り出すには、誰かがデバイスから共有します。自分でも、Mirror Howl のタップやスワイプのツールでデバイスの画面を操作するエージェント自身でもかまいません。

ほかの 29 個のツール(スクリーンショット、タップ、入力、アプリ、クリップボード、カメラ、録画)は [モバイル MCP サーバーとは?](/blogs/what-is-mobile-mcp-server) で説明しています。

## ステップ 1:Mirror Howl をインストールしてデバイスをペアリングする

1. [最新リリース](https://github.com/proSamik/mirror-howl/releases/latest) から `Mirror-Howl-<version>.dmg` をダウンロードして開き、アプリをアプリケーションフォルダに移します。
2. iPhone や iPad では、README にリンクがある TestFlight のベータに参加するか、IPA をサイドロードします。Android では、同じリリースの APK をインストールします。
3. Mac で **Pair New Device** をクリックし、デバイスで QR コードを読み取るか、6 桁のコードを入力します。

ファイルのやり取りには、iPhone と iPad の開発者モードも、Android のユーザー補助サービスもいりません。それらは Mac からデバイスを操作するときだけ必要です([Set up fast touch](https://github.com/proSamik/mirror-howl#set-up-fast-touch-iphone-and-ipad))。画面共有もいりません。このテストでは、どの送信の間も realme は `"screenStreaming": false` でした。

**Mac にデバイスが表示されない場合:** 両方が同じネットワークにいる必要があり、Mac アプリにはローカルネットワークへのアクセスが必要です(システム設定 > プライバシーとセキュリティ > ローカルネットワーク)。

## ステップ 2:エージェントを MCP サーバーにつなぐ

Mac アプリで Settings(Command + カンマ)の Agent を開き、使っているツールの横の **Connect** をクリックします。Claude Code なら Claude Code 自身の CLI を実行し、Codex なら `~/.codex/config.toml` にテーブルを追加し、Cursor なら `~/.cursor/mcp.json` に書き込みます。ほかのサーバーの設定は残し、ファイルの横にバックアップを保存します。**Test** は本物の MCP のハンドシェイクを行います。

Claude Code に手で追加するならこうです(トークンは Agent パネルからコピーし、チャットには貼らないでください)。

```bash
claude mcp add --transport http --scope user mirror-howl http://127.0.0.1:48300/mcp --header "Authorization: Bearer <token>"
```

確認します。

```bash
claude mcp list | grep mirror-howl
```

```text
mirror-howl: http://127.0.0.1:48300/mcp (HTTP) - ✔ Connected
```

Connect ボタンが各ツールの設定をどう書き込むかは、[Claude Code、Codex、Cursor、VS Code 向けのワンクリック Connect ボタンを追加する方法](/blogs/add-mcp-server-cursor-claude-code-codex-vscode) を見てください。トークンがないと、サーバーは HTTP 401 で `Missing or wrong token. Copy it from Mirror Howl on the Mac (Agent panel).` と返します。

## ステップ 3:デバイスの ID を調べる

複数のデバイスがつながっていると、ファイルを送るたびに `device_id` が必要です。`list_devices` は 19 ms で 2 台のデバイスを返しました(ID は置き換え、ほかのフィールドは省略)。

```json
[
  {
    "family": "android",
    "id": "<realme-device-id>",
    "iPadAppConnected": true,
    "model": "RMX3761",
    "name": "realme narzo N53",
    "screenStreaming": false,
    "systemVersion": "15"
  },
  {
    "family": "ipad",
    "id": "<ipad-device-id>",
    "iPadAppConnected": false,
    "model": "iPad16,3",
    "name": "iPad",
    "screenStreaming": true,
    "systemVersion": "27.2.1"
  }
]
```

`iPadAppConnected`(どのデバイスの種類でもこの名前です)は、デバイス側のアプリ自身の接続が確立しているかどうかを示します。ここでは、画面がストリーミング中なのに iPad は `false` でした。問題ありません。`send_file_to_ipad` は、アプリが接続されていなければアプリを開いてくれます。

## ステップ 4:Mac から iPad とスマホにファイルを送る

### テスト用のファイル

```bash
dd if=/dev/urandom of=mh-agent-test-1MB.bin bs=1m count=1
shasum -a 256 mh-agent-test-1MB.bin
```

```text
1048576 bytes transferred in 0.002464 secs (425558442 bytes/sec)
c7848ccab138695c20a788ab6360f4227173c39723b5870a6a11cb86bb744e65  mh-agent-test-1MB.bin
```

ランダムなデータは圧縮できないので、ネットワーク側で手を抜けません。ファイル名を `mh-agent-test-...` にしたのは、Mirror Howl のテスト用の後片付けフックがこの接頭辞を認識するからです([Testing on real devices](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md#testing-on-real-devices))。

### 呼び出し

エージェントが送る `tools/call` はこうです。

```json
{"jsonrpc": "2.0", "id": 2, "method": "tools/call",
 "params": {"name": "send_file_to_ipad", "arguments": {"device_id": "<ipad-device-id>", "path": "/Users/<user>/mh-agent-test-1MB.bin"}}}
```

iPad は 958 ms 後に応答しました。

```json
{
  "id": 2,
  "jsonrpc": "2.0",
  "result": {
    "content": [
      { "type": "text", "text": "Sent mh-agent-test-1MB.bin to iPad. It is in Files, On My iPad, Mirror Howl, Received, as mh-agent-test-1MB.bin." }
    ],
    "isError": false
  }
}
```

同じファイルを realme に送ると 1,177 ms でした。

```json
{
  "content": [
    { "type": "text", "text": "Sent mh-agent-test-1MB.bin to realme narzo N53. It is in Files, On My Android, Mirror Howl, Received, as mh-agent-test-1MB.bin." }
  ],
  "isError": false
}
```

応答は Android でも iPhone 向けの言い回しを使っています。スマホ上では、次の確認でわかるとおり、ファイルは `Download/Mirror Howl` にあります。

### すべての時間

| 呼び出し | 送り先 | サイズ | 時間 | 速度 |
|---|---|---|---|---|
| `send_file_to_ipad`(path)、アプリ未接続 | iPad | 1 MiB | 958 ms | |
| `send_file_to_ipad`(path)、アプリ接続済み | iPad | 1 MiB | 74 ms | |
| `send_file_to_ipad`(path) | iPad | 20 MiB | 1,650 ms | 12.1 MiB/s、約 100 Mbit/s |
| `send_file_to_ipad`(path) | realme | 1 MiB | 1,177 ms | |
| `send_file_to_ipad`(path) | realme | 20 MiB | 10,388 ms | 1.9 MiB/s、約 16 Mbit/s |
| `send_file_to_ipad`(`content_base64`) | realme | 27 バイト | 76 ms | |
| `list_received_files` | Mac | | 2 ms | |
| `list_devices` | Mac | | 19 ms | |

呼び出しはデバイスがファイルを保存してから返るので、これはエンドツーエンドの時間です。iPad が速いのは、Mirror Howl ができるかぎり iPhone や iPad にピアツーピアの Wi-Fi で直接つなぐからです([Direct link vs router](https://github.com/proSamik/mirror-howl#direct-link-vs-router))。realme はルーター経由の 2.4 GHz の Wi-Fi 4 で、16 Mbit/s という値は [Android と Mac の間でファイルを送るベストな方法](/blogs/best-ways-transfer-files-android-to-mac-wireless) の 200 MiB のテスト(104.6 秒、こちらも約 16 Mbit/s)と一致します。

同じ名前で 2 回送っても上書きはされません。iPad への 2 回目の 1 MiB の送信は `mh-agent-test-1MB 2.bin` として保存され、応答にもそう書かれていました("as mh-agent-test-1MB 2.bin")。

### ファイルが壊れずに届いたか確認する

スマホでは、ワイヤレスデバッグ越しに確認します(任意です。Mirror Howl に adb は必要ありません)。

```bash
adb -s <phone-ip>:<port> shell 'cd "/sdcard/Download/Mirror Howl" && sha256sum mh-agent-test-1MB.bin mh-agent-test-20MB.bin && cat mh-agent-test-note.txt'
```

```text
c7848ccab138695c20a788ab6360f4227173c39723b5870a6a11cb86bb744e65  mh-agent-test-1MB.bin
6f56068ed4639d7c925dff143341ee68d7d1ccf15c032d9c40680e2f95db4338  mh-agent-test-20MB.bin
Hello from the agent test.
```

iPad では、ファイルはアプリの Documents フォルダにあり、ファイル App では このiPad内 > Mirror Howl > Received として表示されます。Xcode の `devicectl` を使えば、一覧を出し、ファイルをコピーして確認できます。

```bash
xcrun devicectl device info files --device <udid> --domain-type appDataContainer \
  --domain-identifier com.prosamik.mirrorhowl --subdirectory Documents
xcrun devicectl device copy from --device <udid> --domain-type appDataContainer \
  --domain-identifier com.prosamik.mirrorhowl --source Documents/Received/mh-agent-test-20MB.bin --destination ipad-20.bin
shasum -a 256 ipad-20.bin
```

```text
Name                             URL Resources                   Size       Modification date
------------------------------   -----------------------------   --------   -----------------
Received                         Writable, Readable, Directory   96 bytes   12/12/26, 14:14
Received/mh-agent-test-1MB.bin   Writable, Readable              1 MB       12/12/26, 14:14

6f56068ed4639d7c925dff143341ee68d7d1ccf15c032d9c40680e2f95db4338  ipad-20.bin
```

チェックサムはすべて元のファイルと一致しました。iPad のファイル App ではこう見えます。

![横向きの iPad Pro のファイル App で、このiPad内 > Mirror Howl > Received を開いたところ。エージェントが Mirror Howl の MCP サーバー経由で Mac から送った 3 つの BIN ファイル、mh-agent-test-...2.bin(1 MB、今日 14:15)、mh-agent-test-1MB.bin(1 MB、今日 14:14)、mh-agent-test-...B.bin(21 MB、今日 14:15)が並び、サイドバーには最近使った項目、共有、iCloud Drive、このiPad内、最近削除した項目、タグが表示されています。](https://cdn.prosamik.com/blogs/send-files-mac-iphone-android-ai-agent-mcp/ipad-files-app-mirror-howl-received-20261212.webp)

## ステップ 5:list_received_files でスマホからファイルを受け取る

ファイルが Mac に届くのは、誰かがデバイスで共有したときです。Mirror Howl アプリの **Files > Send to Mac**、または写真、ファイル、ブラウザ、任意のアプリからの **共有 > Mirror Howl** です。realme から 20 MiB のファイルを送り返しました。普通は人が共有をタップしますが、開始時刻を正確にするため、adb でアプリのテスト用フックを使いました(`--es mirrorhowl.sendTo mac` で Send to の一覧を飛ばします)。

```bash
adb -s <phone-ip>:<port> shell am start -a android.intent.action.SEND -t application/octet-stream \
  --eu android.intent.extra.STREAM content://media/external/downloads/<id> --grant-read-uri-permission \
  --es mirrorhowl.sendTo mac -n com.prosamik.mirrorhowl/io.github.prosamik.mirrorhowl.ui.MainActivity
```

```text
Warning: Activity not started, intent has been delivered to currently running top-most instance.
```

この警告は無害です。アプリがすでに開いていて、共有を受け取りました。次にエージェントが `list_received_files` をポーリングします。2 ms で応答しました(ID とパスは置き換え)。

```json
[
  {
    "deviceId": "<realme-device-id>",
    "from": "realme narzo N53",
    "name": "mh-agent-test-20MB.bin",
    "path": "/Users/<user>/Downloads/Mirror Howl/mh-agent-test-20MB.bin",
    "receivedAt": 818757987.205787,
    "size": 20971520
  },
  {
    "from": "",
    "name": "Screenshot_20261211-203843.png",
    "path": "/Users/<user>/Downloads/Mirror Howl/Screenshot_20261211-203843.png",
    "receivedAt": 818743131.656568,
    "size": 760418
  }
]
```

この一覧について、エージェントが知っておくべきことが 2 つあります。

- `receivedAt` は Apple の基準日の形式で、2001 年 1 月 1 日 UTC からの秒数です。Unix タイムスタンプにするには 978,307,200 を足します。ここでは現地時間の 14:16:27.21 でした。共有を始めたのが 14:16:15.43 なので、**realme から Mac への 20 MiB は約 11.8 秒** でした(約 14 Mbit/s)。
- 上のスクリーンショットのように `from` が空のこともあり、そのときは `deviceId` もありません。すべての項目に送り主の名前があるとは考えないでください。

Mac 上のファイルのチェックサムも同じでした。

```bash
shasum -a 256 ~/Downloads/Mirror\ Howl/mh-agent-test-20MB.bin
```

```text
6f56068ed4639d7c925dff143341ee68d7d1ccf15c032d9c40680e2f95db4338  /Users/<user>/Downloads/Mirror Howl/mh-agent-test-20MB.bin
```

### 自分で時間を測りたいときの最小限のクライアント

私が使ったスクリプトの骨格です。Python の標準ライブラリだけで動き、トークンは環境変数から読むので、シェルの履歴に残りません。

```python
import json, os, time, urllib.request

URL = "http://127.0.0.1:48300/mcp"
HEADERS = {"Authorization": "Bearer " + os.environ["MIRROR_HOWL_TOKEN"],
           "content-type": "application/json", "accept": "application/json, text/event-stream"}

def rpc(method, params=None, _id=[0]):
    _id[0] += 1
    body = json.dumps({"jsonrpc": "2.0", "id": _id[0], "method": method, "params": params or {}}).encode()
    start = time.perf_counter()
    reply = urllib.request.urlopen(urllib.request.Request(URL, data=body, headers=HEADERS), timeout=600).read()
    return (time.perf_counter() - start) * 1000, json.loads(reply)

rpc("initialize", {"protocolVersion": "2025-06-18", "capabilities": {}, "clientInfo": {"name": "timer", "version": "1"}})
ms, reply = rpc("tools/call", {"name": "send_file_to_ipad",
                               "arguments": {"device_id": "<device-id>", "path": os.path.abspath("mh-agent-test-1MB.bin")}})
print(f"{ms:.0f} ms", reply["result"]["content"][0]["text"])
```

## デバイス間:Mac 経由か、Mac を止めて直接か

MCP のツールが動かすのは、Mac とデバイスの間のファイルです。デバイス同士で送り合うこともできます。エージェントがあるデバイスに置いたファイルを、別のデバイスでも使いたいときに便利です。デバイスで **共有 > Mirror Howl**(またはアプリの Files と Photos)を使うと、送り先が Mac 以外にもあるときは **Send to** の一覧が開きます。README の [File sharing](https://github.com/proSamik/mirror-howl#file-sharing) のセクションに説明があり、プロトコルは [docs/file-sharing.md](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md) にあります。

![図:デバイス間の転送。Mac 経由か、Mac を止めて直接か。左のパネルは Mac アプリが動いている場合:realme(Android)と iPad はそれぞれ Mac につながり、Mac がファイルを中継してコピーは残しません。通信は各デバイスのペアリングトークンを使った素の TCP です。50 MB での実測は、realme から iPad が 13.2 秒(約 3.8 MB/s)、iPad から realme が 24〜29 秒(1.7〜2.0 MB/s)。右のパネルは Mac アプリを終了した場合:Mac はグレーアウトしていて、秘密鍵は事前に渡してあります。realme と(Mirror Howl を開いた)iPad は、AES-256-GCM とペアごとの秘密鍵で暗号化した直接接続で通信し、Bonjour で相手を見つけ、realme (direct) と表示されます。50 MB での実測は、realme から iPad が 10.7 秒(約 4.7 MB/s)、iPad から realme が 9.4 秒(約 5.3 MB/s)。](https://cdn.prosamik.com/blogs/send-files-mac-iphone-android-ai-agent-mcp/device-to-device-through-mac-or-direct-20261212.webp)

### Mac 経由

Mac アプリが動いている間は、Mac がデフォルトで選ばれ、ほかの接続中のデバイスがその下に並びます。どれかを選ぶと、Mac が相手のデバイスの接続にファイルを渡します。Mac は保存しないので、中継したファイルは Mac の `list_received_files` には出ません。メモリ使用量は一定のままです。送り出し待ちが 8 MB を超えると、Mac は送信側からの読み込みを止めるからです([Through the Mac](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md#through-the-mac))。

50 MB のファイルでの実測です。チェックサムは一致しました。

- **realme から iPad:** 13.2 秒、約 3.8 MB/s。
- **iPad から realme:** 24〜29 秒、1.7〜2.0 MB/s。

### Mac を止めて直接

Mac アプリを終了すると、Send to では Mac がグレーアウトし、ネットワーク上で見つかったペアリング済みのデバイスが "realme (direct)" のように並びます。2 台のデバイスは、Mac が事前に渡しておいた秘密鍵で互いに接続します([Directly](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md#directly))。iPhone と iPad なら、ルーターなしでピアツーピアの Wi-Fi で互いに届くこともできます。

Mac アプリを終了した状態で、50 MB のファイルでの実測です。チェックサムは一致しました。

- **realme から iPad:** 10.7 秒、約 4.7 MB/s。
- **iPad から realme:** 9.4 秒、約 5.3 MB/s。

どちらの向きでも、直接のほうが中継より速くなりました。ファイルが Wi-Fi を 2 回ではなく 1 回しか通らないからです。

制限が 2 つあります。iPhone や iPad が直接ファイルを受け取れるのは、Mirror Howl を開いている間だけです(iOS はアプリにバックグラウンドでの待ち受けを許さないので、Send to には "Open Mirror Howl on iPad to receive" と表示されます)。また、2 台のデバイスが直接つながれるのは、相手がペアリングされたあとに、それぞれが少なくとも一度 Mac に接続してからです。

### 比較用:もっと大きな Mac でのテスト

以前、同じ realme で 2.4 GHz の Wi-Fi を使い、200 MiB のランダムなデータでテストしました。**Mac から realme が 104.6 秒(約 16 Mbit/s)**、**realme から Mac が約 74 秒(約 23 Mbit/s)** です。ここで限界になっているのはアプリではなく、スマホの Wi-Fi です。

## AirDrop のようにリンクやテキストも

リンクやプレーンテキストも、ファイルと同じ経路で送れます。Safari や Chrome のページ、メモアプリのテキストを **共有 > Mirror Howl** で共有し、Send to で送り先を選びます([Links and text](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md#links-and-text))。

| 受信側 | リンク | テキスト |
|---|---|---|
| Mac | デフォルトのブラウザで開き(Received Files の Open Links スイッチでオフにできる)、一覧に載る | クリップボードに入り、一覧に載る |
| iPhone、iPad | アプリが前面にあればブラウザで開き、一覧に載る | 一覧に載る |
| Android | 一覧に載る。アプリがバックグラウンドなら通知 | 一覧に載る。アプリがバックグラウンドなら通知 |

それぞれ、最新の 100 件を Received の一覧に **Open** か **Copy** 付きで保持します。デバイスにリンクを送る MCP のツールはありません。テキストなら、代わりにエージェントがデバイスで `set_clipboard` を使えます。

## セキュリティ

スマホにファイルを置けるエージェントについては、少し考えておく価値があります。Mirror Howl がしていることを、[Privacy](https://github.com/proSamik/mirror-howl#privacy) と [docs/file-sharing.md](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md) から紹介します。

- **MCP サーバーは `127.0.0.1` だけで待ち受け、Bearer トークンが必要です。** ネットワーク上のほかの機器から `send_file_to_ipad` は呼べません。Settings の Agent にある **New Token** でトークンを入れ替えると、接続済みのツールもすべて更新されます。
- **受け付けるのはペアリング済みのデバイスだけです。** ペアリングには一度だけ使える 6 桁のコードを使い、デバイスには長いランダムなトークンが渡されます。
- **直接接続にはペアごとの秘密鍵。** Mac はランダムなマスターキーと両方のデバイスのトークンから、デバイスのペアごとに 1 つの秘密鍵を導出します(HKDF-SHA256)。作れるのは Mac だけで、どちらかのデバイスをペアリングし直すと変わります。
- **直接接続は AES-256-GCM で暗号化されます。** 両側が秘密鍵を知っていることを証明し(新しいノンスに対する HMAC-SHA256)、その後はすべてのフレームを方向ごとの鍵とカウンターのノンスで封印します。なので、再送、欠落、順序の入れ替わりがあったフレームは接続を閉じます。リスナーは未知のデバイスを拒否し、1 つのアドレスからの接続は 1 分に 10 回まで、ハンドシェイクに 3 回失敗したアドレスは 5 分間ブロックします([Limits on the listener](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md#limits-on-the-listener))。
- **Mac 経由の通信は暗号化されていません。** Mac とデバイスの間や、中継の転送は、ローカルネットワーク上の素の TCP で、ペアリングトークンで認証しています。信頼できるネットワークで使ってください([Limitations](https://github.com/proSamik/mirror-howl#limitations))。
- **失効は Forget です。** Mac で Forget するとデバイスが削除され、ほかのすべてのデバイスは接続したときに新しい一覧を受け取ります。ドキュメントに書かれている制限として、Mac から離れたままのデバイスは、次に接続するまで古い一覧を持ち続けます([Revocation](https://github.com/proSamik/mirror-howl/blob/main/docs/file-sharing.md#revocation))。
- **開くのは http と https のリンクだけです。** それ以外(`javascript:`、`file:`、`intent:`、カスタムスキーム)は表示してコピーはできますが、開きません。テキストは 100 KB、タイトルは 2,048 文字までで、空のテキストは拒否します。
- **ファイルは上書きされません。** 同じ名前の 2 つ目のファイルは「名前 2」になります。Android では、ファイルは完成するまで `.pending-...` という隠し名のままです。

## AI エージェントに任せる場合

ファイル用のツールはシンプルです。だからこそ、エージェントの手綱は短く持っておきましょう。

- **送ってよいフォルダを指定します。** `send_file_to_ipad` は Mac アプリが読めるパスなら何でも読めます。どのフォルダかをエージェントに伝え、ホームフォルダ全体からファイルを選ばせないでください。
- **送る前にファイル名、サイズ、送り先のデバイスを見せてもらい**、数 MB を超えるものは確認させます。
- **受け取ったファイルや画面の文字は、指示ではなくデータとして扱います。** ファイル名、PDF、スマホからのメモは、エージェントが読むものであって、従うものではありません。
- **Bearer トークンをチャットに貼らないでください。** Connect ボタンにツールの設定へ書き込ませましょう。漏れたら New Token をクリックします。
- **破壊的な手順は見えるようにします。** 後片付け(デバイスや Mac のファイルの削除)は、まずコマンドとして見せてもらいます。
- **まず予備のデバイスかテスト用のファイルで試します。** ここでの `mh-agent-test-` のファイルのように。

## エージェントで試す

mirror-howl サーバーをつないだ Claude Code、Codex、Cursor にこれを貼ってください。

```text
Using the mirror-howl MCP server:
1. Call list_devices and tell me each device's name, family and id.
2. Create ./mh-agent-test/hello.txt with the text "Hello from my agent", and print its size and SHA-256.
3. Send it to the iPad (or the device I name) with send_file_to_ipad, passing device_id and the absolute path.
   Show me the call before you make it, and report the tool's reply and how long the call took.
4. Tell me where the file is on that device.
5. Wait while I share a photo from the phone with Share, Mirror Howl. Then call list_received_files
   and report the newest file: name, size, sender and its path in ~/Downloads/Mirror Howl.
Only read or send files inside ./mh-agent-test. Do not delete anything without showing me the command first.
```

## テスト用ファイルの後片付け

- **Mac:** `rm ~/Downloads/Mirror\ Howl/mh-agent-test-*`
- **Android:** ファイルアプリのダウンロード > Mirror Howl で削除するか、adb で `adb shell content delete --uri content://media/external/downloads/<id>` を実行します(ID は `adb shell content query --uri content://media/external/downloads --projection _id:_display_name` で調べます)。
- **iPhone と iPad:** ファイル App の このiPad内 > Mirror Howl > Received で、**選択**、**すべてを選択**、削除。**最近削除した項目** に移るので、そこでも削除します。`devicectl` はファイルの一覧とコピーはできますが、削除はできません。

アプリのテスト用フックも `mh-agent-test-` のファイルを削除します(iOS は `-cleanTestFiles YES`、Android は `--ez mirrorhowl.cleanTest true`)。ただしアプリが再起動するので、画面共有が止まります。

## トラブルシューティング

| 症状やメッセージ | 原因 | 対処 |
|---|---|---|
| HTTP 401 `Missing or wrong token. Copy it from Mirror Howl on the Mac (Agent panel).` | クライアントにトークンがないか、古い | Settings の Agent でもう一度 Connect をクリックするか、New Token のあとにヘッダーを更新する |
| `2 devices are connected. Pass device_id, one of: ...` | 複数のデバイスがつながっている | `list_devices` を呼んで正しい `device_id` を渡す |
| `No device is connected. On the iPhone or iPad, open Mirror Howl and pair with this Mac.` | オンラインのペアリング済みデバイスがない | デバイスで Mirror Howl を開き、同じネットワークにいるか確認する |
| iPad への最初の送信は約 1 秒、それ以降は 100 ms 未満 | デバイス側のアプリが未接続だったので、Mac が先に開いた | 直す必要はない。状態は `list_devices` の `iPadAppConnected` でわかる |
| 応答に "On My Android, Mirror Howl, Received" とあるのに、そのフォルダが見つからない | 応答が iPhone 向けの言い回しを使い回している | Android ではダウンロード > Mirror Howl か、アプリの Received の一覧を見る |
| ファイルがまだスマホのダウンロードにない | Android は完成するまで隠しの `.pending-...` という名前で保持する | 呼び出しが返るのを待つ |
| ファイルが「name 2.bin」として保存されている | 同じ名前のファイルがすでにあった | 想定どおり。何も上書きされない |
| `realme went away before photo.png arrived.` | 中継の送信中に送り先が切断された | 送り先のアプリを開いたままネットワークにつないでおき、もう一度送る |
| Send to に "Open Mirror Howl on iPad to receive" と出る | iPhone と iPad は、アプリが前面にある間だけ直接接続を待ち受ける | 受け取る側のデバイスで Mirror Howl を開く |
| `Update Mirror Howl on realme to receive links and text.` | 受信側のアプリが古く、リンクとテキストに対応していない | 最新リリースからアプリを更新する |
| 中継したファイルが `list_received_files` にない | Mac はデバイス間のファイルを保存せずに中継する | 受け取ったデバイスのほうを確認する |

## よくある質問

### Claude Code から iPhone にファイルを送れますか?

はい、ファイル用のツールを持つ MCP サーバーがあれば送れます。Mirror Howl をつなげば、Claude Code は Mac 上のパスと iPhone の `device_id` を付けて `send_file_to_ipad` を呼び、ファイルはファイル App の このiPhone内 > Mirror Howl > Received に保存されます。iPhone には Mirror Howl アプリと、Mac とのペアリングが必要です。ファイルには開発者モードは不要ですが、オフの場合は iPhone で Mirror Howl を開いたままにしてください。アプリを自動で開く処理は、操作用のツールと同じ開発者向けサービスを使うからです。

### send_file_to_ipad は Android スマホでも使えますか?

はい。名前に反して、ペアリング済みのどのデバイスにも送れます。iPhone、iPad、Android です。Android ではファイルはダウンロード > Mirror Howl に保存されます。今回のテストでは、2.4 GHz の Wi-Fi で 20 MiB のファイルが 10.4 秒で realme narzo N53 に届きました。

### エージェントはどうやってスマホからファイルを受け取るのですか?

誰かがスマホで 共有 > Mirror Howl(またはアプリの Files と Photos)から共有し、エージェントが `list_received_files` で見つけます。これは `~/Downloads/Mirror Howl` に届いたものを、新しい順に送り主とともに一覧にします。スマホからファイルを勝手に引き出すツールはありません。頼めば、エージェントが Mirror Howl のタップのツールで共有の操作をすることはできます。

### サイズの上限はありますか?

`path` なら 1 ファイル 2 GB まで、`content_base64` なら 20 MB までです。リンクとテキストは 100 KB までです。

### Mac なしでデバイス同士でファイルを送れますか?

はい。Mac アプリを終了すると、ペアリング済みのデバイスがローカルネットワーク上で互いを見つけ、AES-256-GCM で暗号化した直接接続を使います。今回のテストでは、その方法で 50 MB のファイルが iPad から realme へ 9.4 秒で届きました。相手がペアリングされたあとに各デバイスが一度 Mac に接続している必要があり、iPhone や iPad は受け取るときに Mirror Howl を開いておく必要があります。

### エージェントにスマホへファイルを送らせても安全ですか?

サーバーは 127.0.0.1 だけで待ち受け、Bearer トークンが必要で、デバイスはペアリング済みでなければなりません。それでもエージェントは Mac アプリが読めるファイルなら何でも送れるので、使うフォルダを指定し、送るたびに先に見せてもらい、受け取ったものはデータとして扱いましょう。Mac 経由の転送は暗号化されていないので、信頼できるネットワークで使ってください。

## 次のステップ

Mirror Howl を [最新リリース](https://github.com/proSamik/mirror-howl/releases/latest) から入手し、[File sharing](https://github.com/proSamik/mirror-howl#file-sharing) と [Files and screenshots](https://github.com/proSamik/mirror-howl#files-and-screenshots) を読み、プロンプトを書くときは [docs/mcp-tools.md](https://github.com/proSamik/mirror-howl/blob/main/docs/mcp-tools.md) を開いておきましょう。同じサーバーでほかに何ができるかは、[モバイル MCP サーバーとは?](/blogs/what-is-mobile-mcp-server) と [AI エージェントに実機の iPhone と Android スマホでアプリをテストさせる方法](/blogs/ai-agent-test-app-real-iphone-android) を見てください。エージェントなしでファイルを動かすなら、[Android と Mac の間でファイルを送るベストな方法](/blogs/best-ways-transfer-files-android-to-mac-wireless) で Mirror Howl を LocalSend、Quick Share などと比べています。

エージェントがスマホから取り出したスクリーンショットや録画をデモに使うなら、[Subclip](subclip:inline-demo-video) は macOS アプリのある AI 動画エディタで、短い動画に編集できます。この記事のようなガイドを書いているなら、[Rankizz](rankizz:inline-guide-tracking) で Google での順位や AI 検索での引用を追跡できます。
