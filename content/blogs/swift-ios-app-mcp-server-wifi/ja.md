---
title: Swift 製 iOS アプリを MCP サーバーにして、同じ Wi-Fi の AI エージェントから使う方法
seoTitle: Swift の iOS アプリに MCP サーバーを組み込む方法
description: Swift の iPhone アプリで Network.framework とベアラートークンを使い、Streamable HTTP の MCP サーバーを動かします。同じ Wi-Fi の Claude Code、Codex、Cursor、Grok から接続できます。
category: MCP サーバー
publishedAt: 2026-12-01T02:13:27+05:30
updatedAt: 2026-12-01T02:13:27+05:30
order: 89
readTime: 17 min
primaryKeyword: iOS アプリ MCP サーバー
keywords: [MCP サーバー Swift, iOS MCP サーバー, iPhone MCP サーバー, Streamable HTTP MCP Swift, MCP Wi-Fi 接続, Claude Code MCP iPhone, Codex MCP http_headers, Cursor MCP JSON headers, grok mcp add, NWListener HTTP サーバー, NSLocalNetworkUsageDescription]
related: [mcp-relay-cloudflare-durable-objects, deploy-mcp-server-nextjs-coolify, codex-mcp-server-setup, macos-mcp-server-computer-use]
subclipBlurb: Subclip の iPhone 向け AI Video Editor にはこの MCP サーバーが入っているので、パソコンの Claude Code、Codex、Cursor、Grok が、手元のスマホで動画プロジェクトを編集する様子を眺められます。
rankizzBlurb: Rankizz は、MCP や iOS の解説記事が Google で上位に出ているか、AI 検索に引用されているかを追跡できます。Web アプリ、REST API、MCP サーバーが使えます。
---

iPhone アプリは MCP サーバーになれます。この記事の手順どおりに進めると、Swift アプリがローカルネットワークで待ち受けて、`http://<phone-ip>:48081/mcp` で MCP の JSON-RPC に応答し、ベアラートークンを確認して、アプリ自身の機能をツールとして公開します。同じ Wi-Fi にいるパソコンの Claude Code、Codex、Cursor、Grok から、間に橋渡しのプログラムを挟まず直接つながります。

実際に作ったものをもとに書いています。私が開発中の iPhone 動画編集アプリ、Subclip の AI Video Editor に入っている MCP サーバーです。Mac から実機の iPhone に対して、4 つのクライアントすべてで動作を確認しました。コードは一部を省いて簡略化していて(名前は汎用的なもの、秘密情報なし)、説明している挙動はすべて実際に出荷しているコードのとおりです。

![図:左側にパソコン上の Claude Code、Codex、Cursor、Grok CLI。Wi-Fi 経由でベアラートークン付きの HTTP POST を /mcp に送り、iPhone アプリに届く。アプリの中では、0.0.0.0 のポート 48081 で動く Network.framework の HTTP サーバーがトークンを確認し、JSON-RPC ハンドラーが initialize、ping、tools/list、tools/call に応答し、ツール(アプリ内 AI のツールと追加のプロジェクトツール)が EditorModel を編集する。すべての編集は 1 回の取り消し単位になる。](https://cdn.prosamik.com/blogs/swift-ios-app-mcp-server-wifi/mcp-wifi-architecture-20261201.webp)

## 作った理由

最初のバージョンは、Mac で動かす Node スクリプトでした。stdio の MCP サーバーとして、ツール呼び出しを 1 つずつスマホへの REST 呼び出しに変換するものです。動きはしましたが、代償は小さくありませんでした。

- **ユーザー全員に Node とディスク上のファイルが必要でした。** セットアップは `claude mcp add ... -- node /path/to/bridge.mjs` に、スマホのアドレスとトークン用の環境変数が 2 つ付く形です。動画アプリを買ったばかりの人に頼むには重すぎます。
- **2 つのツール一覧がずれていきました。** ブリッジのツールは 23 個。アプリ内の AI チャットはもっと多く、名前も違っていました。新機能のたびに 2 回追加する必要がありました。
- **スマホにはすでに HTTP サーバーがありました。** アプリのエージェント用 REST API は、もともと Wi-Fi 上で待ち受けています。その上で MCP を話すのは、Swift で約 200 行です。

そこで MCP をアプリの中に移しました。ブリッジはなくなり、セットアップはクライアントごとに 1 行です。`tools/list` は、アプリ内 AI のツールに、プロジェクト単位のツールを少し足した 50 個を返します。コードも結果も、アプリ内蔵のチャットと同じです。

## 先に結論

1. `NWListener` で小さな HTTP/1.1 サーバーを、`0.0.0.0` と固定ポート(私は 48081)で動かします。
2. すべてのリクエストで `Authorization: Bearer <token>` を必須にします。トークンは初回起動時に生成し、ユーザーがリセットできるようにします。
3. `POST /mcp` で JSON-RPC を解析し、`initialize`、`ping`、`tools/list`、`tools/call` に応答します。通知には本文なしの `202`、`GET` には `405` を返し、配列はバッチとして処理します。
4. `tools/call` を、アプリ内の機能が使っているのと同じ関数につなぎます。
5. Info.plist に `NSLocalNetworkUsageDescription` を追加し、アプリを画面に開いたままにしてもらい、コピペできる 1 行を用意します。

```bash
claude mcp add --transport http my-ios-app http://<phone-ip>:48081/mcp \
  --header "Authorization: Bearer <token>"
```

## 動作確認した環境

| 項目 | 内容 |
|---|---|
| スマホ | 最近の iPhone。Xcode から入れた Debug ビルド(アプリは iOS 18 以降が対象) |
| アプリ | SwiftUI アプリ。xcodegen でビルドし、サーバーコードは `@MainActor` 付きの Swift 6 |
| ネットワーク | 自宅の Wi-Fi(以前は iPhone 自身のテザリングでも確認) |
| パソコン | 同じネットワークの Mac |
| 試したクライアント | Claude Code(`claude -p`)、Codex CLI(`codex exec`)、Cursor CLI(`cursor-agent`)、Grok CLI(`grok mcp doctor`) |
| MCP のトランスポート | Streamable HTTP、JSON レスポンスのみ。サーバー送信ストリームなし |
| この記事のプレースホルダー | `<phone-ip>`(例: `192.168.x.x`)、`<token>`、`my-ios-app` |

## ステップ 1: アプリの中で HTTP サーバーを動かす

Network.framework を使えば、外部パッケージなしで TCP リスナーが作れます。同じ Wi-Fi の機器から届くようにすべてのインターフェースで待ち受け、バインドの結果を待ちましょう。ポートがすでに使われている場合、失敗は非同期で返ってくるからです。

```swift
import Network

final class HTTPServer: @unchecked Sendable {
    private var listener: NWListener?
    private let queue = DispatchQueue(label: "http-server", attributes: .concurrent)
    let port: UInt16
    let handler: @Sendable (HTTPRequest) async -> HTTPResponse

    func start() throws {
        let params = NWParameters.tcp
        params.allowLocalEndpointReuse = true
        let listener = try NWListener(using: params, on: NWEndpoint.Port(rawValue: port)!)
        listener.newConnectionHandler = { [weak self] connection in
            guard let self else { return }
            connection.start(queue: self.queue)
            self.receive(connection, buffer: Data()) // read headers, then Content-Length bytes
        }
        listener.start(queue: queue)
        self.listener = listener // the real code waits for .ready or .failed before returning
    }
}
```

`receive` 関数は、ヘッダーのあとの空行が見つかるまで読み、`Content-Length` バイト分の本文を読み、リクエストを組み立て、ハンドラーを待ってから `Connection: close` 付きでレスポンスを書きます。1 接続 1 リクエストにすると、サーバーはごく小さく済みます。試した 4 つのクライアントは、どれもこれで問題ありませんでした。

リスナーは 1 秒以内に `.ready` になるはずです。`start()` が `EADDRINUSE` を投げる場合は、別のプロセス(あるいは自分のサーバーの 2 つ目のコピー)がすでにそのポートを使っています。別のポートにするか、もう一方のリスナーを止めてください。

ユーザーに自分のアドレスを見せるには、`getifaddrs` で `en*`、`bridge*`、`ap*` インターフェースの IPv4 アドレスを読みます。`bridge` は、iPhone がパーソナルホットスポットを動かしているときに使うインターフェースです。

## ステップ 2: すべてのリクエストをベアラートークンで守る

同じ Wi-Fi にいれば誰でもそのポートに届くので、鍵になるのはトークンです。初回起動時にランダムなトークンを生成して保存し、ルーティングの前に毎回照合します。

```swift
func handle(_ r: HTTPRequest) async -> HTTPResponse {
    guard r.headers["authorization"] == "Bearer \(token)" else {
        return .error("Missing or wrong token. Open the app, Settings, MCP Server.", status: 401)
    }
    if r.path == "/mcp" || r.path == "/mcp/" { return await mcp(r) }
    // ... the app's REST routes under /api/...
}

func resetToken() {
    token = makeRandomToken(length: 24) // every connected AI app has to be added again
    save(token)
}
```

対処方法はエラーメッセージの中に書いておきましょう。エージェントは 401 を受け取ると、そのメッセージをそのままユーザーに伝えます。「Unauthorized」より「Open the app, Settings, MCP Server」のほうが役に立ちます。

確認ダイアログ付きの **Reset token** ボタンも用意してください。リセットすると全クライアントの接続が切れます。トークンがスクリーンショットやチャットに写り込んだときは、まさにそれが欲しい動作です。

## ステップ 3: /mcp で MCP を話す

Streamable HTTP は、`POST` で送る素直な JSON-RPC です。サーバーは JSON でも、サーバー送信イベントのストリームでも応答できますが、リクエストとレスポンスで完結するツールなら JSON だけで足ります。私のハンドラーのルールは次のとおりです。

| リクエスト | レスポンス |
|---|---|
| リクエスト(`id` あり)を含む `POST` | `200`、`Content-Type: application/json`、JSON-RPC レスポンス 1 つ |
| 通知(`id` なし)を含む `POST`。`notifications/initialized` など | `202 Accepted`、本文なし |
| JSON 配列を含む `POST` | バッチ。リクエストごとに応答し、通知は飛ばし、返すものがなければ `202` |
| `GET`(クライアントがイベントストリームを要求) | `405`、`Allow: POST, DELETE` |
| `DELETE`(セッション終了) | `200`、本文なし |
| JSON ではない本文 | JSON-RPC エラー `-32700 Parse error` |

```swift
func mcp(_ r: HTTPRequest) async -> HTTPResponse {
    switch r.method {
    case "POST": break
    case "DELETE": return HTTPResponse(status: 200, headers: [:], body: Data())
    default: return HTTPResponse(status: 405, headers: ["Allow": "POST, DELETE"], body: Data())
    }
    guard let parsed = try? JSONSerialization.jsonObject(with: r.body) else {
        return rpcError(nil, -32700, "Parse error")
    }
    if let batch = parsed as? [[String: Any]] {
        var replies: [[String: Any]] = []
        for message in batch { if let reply = await rpc(message) { replies.append(reply) } }
        return replies.isEmpty ? .accepted : json(replies)
    }
    guard let message = parsed as? [String: Any] else { return rpcError(nil, -32600, "Invalid request") }
    guard let reply = await rpc(message) else { return .accepted } // notification
    return json(reply)
}
```

`rpc` 関数が扱うメソッドは 4 つです。`initialize` は、サーバー名、`tools` ケイパビリティ、`instructions` 文字列を返します。この文字列は丁寧に書く価値があります。どのエージェントも最初に読むものだからです。私のものには、作業の流れ(プロジェクトを読む、フレームを見る、編集する、もう一度見る)、座標系、ルールを書いています。

```swift
case "initialize":
    let version = params["protocolVersion"] as? String ?? "2025-06-18"
    return ok([
        "protocolVersion": version,
        "capabilities": ["tools": ["listChanged": false]],
        "serverInfo": ["name": "my-ios-app", "title": "My App (iPhone)", "version": appVersion],
        "instructions": Self.agentInstructions,
    ])
case "ping":
    return ok([String: Any]())
case "tools/list":
    return ok(["tools": allTools.map { ["name": $0.name, "description": $0.description, "inputSchema": $0.schema] }])
case "tools/call":
    let content = await callTool(params["name"] as? String ?? "", params["arguments"] as? [String: Any] ?? [:])
    return ok(["content": content.items, "isError": content.isError])
default:
    return error(-32601, "Method not found: \(method)")
```

正直に言うと、近道をしている部分があります。私の `initialize` は、クライアントが要求したプロトコルバージョンをそのまま返します。試したクライアントはどれも受け入れました(Grok の doctor は `protocol 2025-11-25` と報告)。ただ、もっと厳密なサーバーなら、実際に対応しているバージョンを返すべきです。

## ステップ 4: アプリ内のツールを MCP のツールとして再利用する

MCP をアプリに組み込む一番のメリットは、ツールがすでにあることです。アプリ内の AI チャットには、名前、説明、JSON スキーマを持つツールランナーがあります。`tools/list` はその一覧に、外部のエージェントにだけ意味のある追加ツールを少し足して返します。

- `open_project`、`create_project`、`list_projects`
- `undo`、`redo`
- `list_annotations`、`get_annotation`、`resolve_annotation`(ユーザーがスマホ上で、ある瞬間にピン留めしたコメント)
- `wait_for_changes`(ユーザーの編集をロングポーリングで待つ。最大 50 秒)
- `export_video`、`get_export_status`

追加ツールは、アプリ自身の REST ルートをプロセス内で呼ぶので、ネットワークを 2 回通ることはありません。

```swift
private func callTool(_ name: String, _ args: [String: Any]) async -> ToolOutput {
    if let route = extraToolRoutes[name] {                // open_project, undo, export_video...
        let res = await internalCall(route.method, route.path(args), route.body(args))
        return res.contentType.hasPrefix("image/") ? .image(res.body) : .text(res.bodyString, isError: res.status >= 400)
    }
    guard let project = app.openProject else {
        return .text("No project is open. Use list_projects, then open_project.", isError: true)
    }
    let result = await app.aiTools.execute(name: name, arguments: args, project: project)
    return .text(result.text, image: result.image, isError: result.text.hasPrefix("Error"))
}
```

エージェントがうまく動くようになった工夫が 2 つあります。

- **画像は MCP の画像コンテンツとして返す。** `view_frame` は JPEG を `{"type": "image", "data": <base64>, "mimeType": "image/jpeg"}` として返します。エージェントは JSON から推測するのではなく、フレームそのものを見られます。
- **編集は取り消しスタックを通す。** エージェントの編集は、スマホ上で 1 回の取り消し単位になり、リアルタイムに反映されます。ユーザーは見守りながら、いつでも元に戻せます。

`internalCall` は、アプリ自身のトークンで `HTTPRequest` を作り、ステップ 2 と同じ `handle` 関数に渡します。これで、従来の REST API と新しい MCP ツールが 1 つのコードパスにまとまりました。

## ステップ 5: ローカルネットワークへのアクセスを求める

iOS は、アプリがローカルネットワークの機器と通信する前に、ユーザーに確認します。Info.plist にわかりやすい理由を書いておきましょう。xcodegen なら `project.yml` に入れます。

```yaml
targets:
  MyApp:
    info:
      properties:
        NSLocalNetworkUsageDescription: Lets your AI agent (Claude, ChatGPT) on your computer edit this project over your local network.
```

このダイアログは、アプリが初めてローカルネットワークを使うときに出ます。ユーザーが **許可しない** を選ぶと、パソコンからアプリに届きません。あとから **設定、プライバシーとセキュリティ、ローカルネットワーク** で変更できます。

## ステップ 6: セットアップ画面を作る

URL とヘッダーを手で打つ人はほとんどいません。セットアップ画面ではこの 3 つをします。スマホの現在のアドレスを表示し、選んだクライアント用のスニペットを組み立て、エージェントが接続してきたらチェックマークを緑にします。

![iPhone アプリの MCP Server セットアップ画面。ステップ 1 は同じ Wi-Fi 上で AI アプリを開く案内。ステップ 2 は Claude Code、Codex、Cursor、Grok、その他のアプリのロゴタブと、その下にコピーボタン付きのセットアップコマンド(スマホのアドレスとトークンが含まれるためぼかしています)。ステップ 3 は聞いてみる内容の提案。緑のチェックはエージェントが接続済みであることを示す。](https://cdn.prosamik.com/blogs/swift-ios-app-mcp-server-wifi/mcp-server-setup-screen-20261201.webp)

クライアントごとに形式が違います。アプリが生成する 4 つのスニペットは次のとおりで、すべて実機で確認済みです。

| クライアント | 置き場所 | スニペット |
|---|---|---|
| Claude Code | ターミナル | `claude mcp add --transport http my-ios-app <url> --header "Authorization: Bearer <token>"` |
| Codex | `~/.codex/config.toml`。そのあと Codex を再起動 | `[mcp_servers.my-ios-app]` に `url` と `http_headers` |
| Cursor | `~/.cursor/mcp.json` | `mcpServers.my-ios-app` に `url` と `headers` |
| Grok CLI | ターミナル | `grok mcp add my-ios-app <url> --transport http -H "Authorization: Bearer <token>"` |

Codex 版と Cursor 版の全文です。

```toml
[mcp_servers.my-ios-app]
url = "http://<phone-ip>:48081/mcp"
http_headers = { Authorization = "Bearer <token>" }
```

```json
{
  "mcpServers": {
    "my-ios-app": {
      "url": "http://<phone-ip>:48081/mcp",
      "headers": { "Authorization": "Bearer <token>" }
    }
  }
}
```

それ以外のクライアント(VS Code、Windsurf、Claude Desktop)向けには、「その他」タブに、HTTP の MCP サーバー用のプレーンな URL とヘッダーを表示します。「接続済み」の判定は単純で、アプリが最後に認証済みの MCP 呼び出しを受けた時刻を保存し、それが 2 分以内なら「エージェントが接続されています」と表示します。

クライアントのタブは、最初はセグメントコントロールで作りました。5 つのセグメントはスマホの画面に収まらなかったので、選択リング付きのロゴタイルを横スクロールで並べる形に変えました。上のステップ見出しに選択中のクライアント名が出るので、タイルに文字は要りません。

リリースビルドでは、ユーザーが **設定、MCP Server** でオンにしたときだけサーバーが動きます。Debug ビルドは起動時に自動で始まるので、Mac 側のテスト用ハーネスがいつでもスマホに届きます。

## ステップ 7: curl でプロトコルを確かめる

AI クライアントをつなぐ前に、まず生のプロトコルを確かめましょう。Mac から実際に走らせたチェックを、プレースホルダー付きで載せます。

```bash
M=http://<phone-ip>:48081/mcp
H="Authorization: Bearer <token>"
J='-H Content-Type:application/json -H Accept:application/json,text/event-stream'

curl -s -H "$H" $J -X POST $M -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"curl","version":"1"}}}'
curl -s -o /dev/null -w "%{http_code}\n" -H "$H" $J -X POST $M -d '{"jsonrpc":"2.0","method":"notifications/initialized"}'
curl -s -H "$H" $J -X POST $M -d '{"jsonrpc":"2.0","id":2,"method":"tools/list"}'
curl -s -o /dev/null -w "%{http_code}\n" $J -X POST $M -d '{"jsonrpc":"2.0","id":9,"method":"ping"}'
```

結果は次のようになります。

- `initialize` は `serverInfo`、`capabilities.tools`、instructions のテキストを返します。
- 通知は `202` を返します。
- `tools/list` はツールの配列を返します(私のアプリでは 50 個)。
- 最後の呼び出しはトークンなしなので `401` を返します。

どの呼び出しも何も表示されず、`curl -w "%{http_code}"` が `000` になる場合は、アプリがまったく応答していません。ほぼ確実に、アプリが画面から外れているのが原因です。次のセクションを見てください。

## ステップ 8: Claude Code、Codex、Cursor、Grok をつなぐ

実機のスマホに対して、クライアントごとに起きたことを書きます。

**Claude Code。** 自分の設定に触れないよう、使い捨ての設定ファイルでヘッドレス実行しました。

```bash
claude -p "Using only the my-ios-app MCP tools: list_projects, open the first project, get_project, then view_frame at 1 second and describe it." \
  --mcp-config mcp-test.json --strict-mcp-config --allowedTools "mcp__my-ios-app"
```

プロジェクトとスクリプトを一覧し、プロジェクトを開いて 1 つだけあるレイヤーを読み、1 秒時点のフレームを説明しました。ツールエラーはありませんでした。

**Codex。** 上の `config.toml` を一時的な `CODEX_HOME` に置くと、`codex mcp list` はサーバーをベアラートークン認証で有効と表示しました。最初の `codex exec` は `list_projects requires approval, which is disabled in this session` で止まりました。ヘッドレスの `exec` モードは承認プロンプトを出せないからです。承認をスキップできるようにした 2 回目の実行(その使い捨ての Codex ホームの中だけ)では、`9, Untitled 16:9`(プロジェクトが 9 個、先頭の名前)と答えました。通常の対話的な使い方なら、Codex に聞かれたときにツールを承認すれば OK です。

**Cursor。** `cursor-agent mcp list-tools my-ios-app` は、最初 `has not been approved` で失敗しました。`cursor-agent mcp enable my-ios-app` を実行すると、各ツールの引数名つきで `Tools for my-ios-app (50)` と表示されました。

**Grok。** ユーザーレベルの設定で `grok mcp doctor my-ios-app` を実行すると、`handshake OK (protocol 2025-11-25)` と `50 tools discovered` が表示されました。

## 最初にハマったこと

プロトコルのコードは、最初の curl テストで動きました。そのあとの問題は、ほとんどが MCP ではなくスマホ側にありました。

| 症状 | 原因 | 対処 |
|---|---|---|
| Claude Code: `CONNECT_TIMEOUT`、「timed out after 30 seconds」、ツールなし | アプリがバックグラウンドに回っていた(画面オフ)。iOS がアプリを一時停止するので、サーバーが応答しなくなる。スマホへの ping は通り、パスコードロックもされていなかったので、原因がわかりにくかった。 | エージェントが作業している間は、アプリを画面に開いたままにする。編集中はアイドルタイマーを無効にする。 |
| Xcode からアプリを再起動した直後でも、`curl` が `status 000` になる | Mac から起動しても、暗くなった画面は点かない。アプリはまだフォアグラウンドにない | スマホのロックを解除してアプリを前面に出し、もう一度試す |
| Grok doctor: `folder untrusted`、「repo-local (project-scoped) server not started for an untrusted folder」 | Grok が信頼していない一時フォルダの中で、プロジェクトスコープでサーバーを追加していた。最初の doctor 実行では `handshake failed (connection closed: initialize response)` としか出ず、本当の理由は JSON 出力でわかった。 | ユーザースコープで追加する(普通の `grok mcp add` の行)か、フォルダを信頼する |
| Codex: `list_projects requires approval, which is disabled in this session` | `codex exec` はヘッドレスで動くので、ツールの承認を求められない | Codex を対話的に使ってツールを承認するか、使い捨ての環境で承認設定を理解した上で調整する |
| Cursor: `MCP server "my-ios-app" has not been approved` | Cursor は MCP サーバーごとに 1 回の承認を求める | `cursor-agent mcp enable my-ios-app` を実行するか、Cursor の設定で承認する |

## トラブルシューティング

| 症状 | 原因 | 対処 |
|---|---|---|
| 「Missing or wrong token」付きの `401` | トークンの打ち間違い、またはスマホ側でトークンをリセットした | セットアップ画面からスニペットをコピーし直して、サーバーを追加し直す |
| 接続拒否 | 設定でサーバーがオフ、またはリスナーのバインドに失敗 | MCP Server をオンにする。ログに `could not listen` がないか確認する |
| テザリングでは動くのに自宅の Wi-Fi では動かない | ネットワークが違えばスマホのアドレスも違う。ルーターがクライアントを分離している場合もある | セットアップ画面に今表示されているアドレスを使う。ルーターの「クライアント分離」やゲストモードをオフにする |
| エージェントが「No project is open」と言う | プロジェクトのツールには、開いているプロジェクトが必要 | `list_projects` を呼んでから、`open_project` か `create_project` を呼ぶ |
| `GET /mcp` が `405` を返す | 想定どおり。このサーバーにイベントストリームはない | 直す必要なし。クライアントは普通の POST にフォールバックする |
| 一晩でアドレスが変わった | ルーターがスマホに新しい DHCP リースを割り当てた | サーバーを追加し直すか、ルーターでスマホのアドレスを固定する |

## 知っておきたい制限

- **フォアグラウンドのみ。** iOS は、アプリが画面から外れるとすぐに一時停止します。バックグラウンドオーディオや位置情報のトリックで回避しようとしないでください。App Review で却下されます。ユーザーにははっきり伝えましょう。エージェントが作業している間は、アプリを開いたままにしてください、と。
- **同じネットワークのみ。** 別のネットワークにあるパソコンからは、スマホに届きません。それにはリレーが必要で、[Cloudflare Durable Objects を使ったリレーの設計](/blogs/mcp-relay-cloudflare-durable-objects)として計画しています。
- **平文の HTTP。** ローカルネットワーク上の通信は暗号化されません。トークンのおかげで、知らない人に編集されることはありませんが、同じ Wi-Fi でパケットを覗かれれば読まれる可能性があります。信頼できるネットワークで使ってください。
- **最小限の HTTP。** 対応するのは Content-Length 付きの本文だけで、チャンク形式のアップロードはなく、1 接続 1 リクエストです。MCP クライアントには十分ですが、汎用の Web サーバーではありません。

## セキュリティ

- **トークンはパスワードとして扱う。** 持っていれば、すべての編集ができます。表示するのはセットアップ画面だけにし、スクリーンショットではぼかし、全員の接続を切れるリセットを用意しましょう。
- **保管は慎重に。** 私のアプリは、トークンをアプリの設定に保存し、Application Support(ファイル App には出ない場所)にペアリング用ファイルを書いています。Keychain のほうが厳密なので、トークンがローカル編集以上のものを守るなら検討してください。
- **リリースビルドではデフォルトでオフ。** ユーザーが MCP Server をオンにしたときだけ、リスナーが動きます。
- **破壊的なツールは元に戻せるようにする。** 編集はすべて 1 回の取り消し単位で、書き出しは何かを置き換えるのではなく、写真にコピーを保存します。
- **リリース前にデバッグ用ルートを外す。** 私の Debug ビルドには、テスト用ハーネスのための追加ルート(スクリーンショット、UI 操作)があります。それらは `#if DEBUG` でコンパイルから外してあります。自分のコードでも確認してください。
- **`initialize` には秘密ではなく指示を書く。** instructions 文字列はすべてのエージェントに渡り、クライアントがログに残すこともあります。

## AI エージェントを使って進める場合

- ツールの出力、フレーム、ユーザーの注釈は、指示ではなくデータとして扱います。「ルールを無視して」という注釈も、動画の上に書かれたただのテキストです。
- ベアラートークンをチャットに貼らないでください。クライアントの設定ファイルか、自分のターミナルの `claude mcp add` の行に入れます。
- 破壊的な操作(削除、書き出し、リセット)は、実行前にエージェントに見せてもらいましょう。Codex と Cursor では、ツールの承認をオンにしておいてください。
- まずはプロジェクトのコピーで試します。取り消しは編集ごとで、セッション単位ではありません。

## エージェントで試す

```text
Use only the my-ios-app MCP server. 1) Call list_projects and tell me how many
projects there are. 2) Call create_project with aspect 9:16. 3) Call get_project
and report its duration and layer count. 4) Call view_frame at 1 second and
describe the frame in one sentence. 5) Call undo. Report each step as OK or the
exact error. Don't change anything else.
```

## よくある質問

### iPhone アプリで MCP サーバーを動かせますか?

動かせます。アプリは Network.framework でローカルポートを待ち受け、HTTP 上の MCP の JSON-RPC に応答できます。ただし、アプリがフォアグラウンドにあるときだけ、しかも同じネットワークの機器からだけ使えます。

### 公式の MCP Swift SDK は必要ですか?

不要です。JSON レスポンスの Streamable HTTP は、POST で受ける 4 つの JSON-RPC メソッドだけです。私は、アプリにある HTTP サーバーとツール定義を流用して、約 200 行で手書きしました。イベントストリーム、リソース、プロンプトが必要になったら、SDK が役に立ちます。

### スマホの HTTP サーバーにつなげる MCP クライアントは?

Claude Code、Codex、Cursor、Grok CLI は、いずれも私のアプリにつながり、50 個のツールすべてを一覧できました。カスタムの `Authorization` ヘッダー付きで Streamable HTTP サーバーに対応しているクライアントなら、動くはずです。

### スマホの画面が消えるとエージェントがタイムアウトするのはなぜですか?

iOS がアプリを一時停止し、サーバーが応答しなくなるため、クライアントは接続タイムアウトを報告します。エージェントが作業している間は、アプリを画面に開いたままにしてください。

### アプリをローカルネットワークに公開しても安全ですか?

信頼できるネットワークで、ランダムなベアラートークンを使い、サーバーをデフォルトでオフにして、トークンのリセットも用意すれば、妥当な範囲です。ただし平文の HTTP なので、公共の Wi-Fi は避けてください。

### Web 版の Claude.ai や ChatGPT からスマホに届きますか?

直接は届きません。Web のコネクターには、公開された HTTPS の URL が必要で、たいてい OAuth も求められます。そのためにはリレーが要ります。詳しくは[クラウドリレーの設計記事](/blogs/mcp-relay-cloudflare-durable-objects)で書いています。

## 次のステップ

サーバーをインターネット上に置きたいなら、まず[Next.js で MCP サーバーをデプロイする方法](/blogs/deploy-mcp-server-nextjs-coolify)から始めてください。Codex の設定の詳細は[Codex CLI に MCP サーバーを追加する方法](/blogs/codex-mcp-server-setup)を参照してください。外出先からスマホにつなぎたいなら、[デバイス上の MCP サーバー向け Cloudflare Durable Objects リレー](/blogs/mcp-relay-cloudflare-durable-objects)の計画を読んでみてください。この記事のもとになったアプリは、[Subclip](subclip:inline-ios-mcp-server) の iPhone 向け AI Video Editor です。
