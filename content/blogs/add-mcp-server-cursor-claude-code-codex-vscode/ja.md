---
title: Claude Code、Codex、Cursor、VS Code 向けのワンクリック接続ボタンを作る方法
seoTitle: Cursor、Codex、VS Code に MCP サーバーをワンクリックで追加する方法
description: Claude Code、Codex、Cursor、VS Code、Claude Desktop が MCP サーバーをどこに保存しているかと、安全にマージ、削除、テストできる Connect ボタンの作り方を解説します。
category: MCP サーバー
publishedAt: 2026-12-12T10:50:00+05:30
updatedAt: 2026-12-12T10:50:00+05:30
order: 161
readTime: 16 min
primaryKeyword: Cursor MCP サーバー 追加
keywords: [Cursor MCP サーバー 追加, add mcp server to cursor, cursor mcp.json, VS Code mcp.json servers, codex config.toml mcp_servers, claude mcp add scope user, Claude Desktop mcp-remote ヘッダー, MCP ワンクリック インストール, MCP サーバー 設定ファイル 場所 Mac, MCP 設定 マージ]
related: [claude-mcp-add-claude-code-scopes, codex-mcp-server-setup, what-is-mobile-mcp-server, oauth-gateway-self-hosted-mcp-claude-connectors]
subclipBlurb: Subclip は macOS アプリと MCP サーバーを持つ AI 動画エディタです。自前のツールを Claude Code や Cursor につなぐのにも、この記事と同じワンクリック接続を使っています。
rankizzBlurb: Rankizz は MCP のセットアップガイドが Google で順位を取れているか、AI 検索に引用されているかを追跡します。Web アプリ、REST API、MCP サーバーがあります。
---

Cursor に MCP サーバーを追加するには、`~/.cursor/mcp.json`(全プロジェクト)か `.cursor/mcp.json`(1 つのプロジェクト)の `"mcpServers"` の下にエントリを書きます。リモートサーバーなら `"url"` が必要で、トークンを使う場合は `"headers"` も足します。Claude Code、Codex、VS Code、Claude Desktop も考え方は同じですが、ファイルも形式もそれぞれ違います。だからこそ、アプリに「Connect」ボタンを作る価値があります。1 回クリックするだけで、ユーザーの AI ツールからサーバーを使えるようになります。

このガイドでは、各ツールの設定ファイルと形式(公式ドキュメントで確認済み)を紹介したうえで、Connect ボタンが何も壊さずにそれを書き込む方法を説明します。上書きではなくマージし、バックアップを取り、パースできないファイルは触らず、きれいに削除し、本物の MCP ハンドシェイクでテストします。コードは、私が作っているオープンソースの Mac アプリ [Mirror Howl](https://github.com/proSamik/mirror-howl)(AGPL-3.0)のものです。Settings の Agent ペインで、内蔵の MCP サーバーに対してまさにこれをやっています。該当ファイルは `MirrorHowlKit/Sources/MirrorHowlKit/AgentClients.swift`、`ConfigJSON.swift`、`Apps/MirrorHowlMac/AgentClientsView.swift` です。スクリーンショット、機能、すべてのダウンロードは [Mirror Howl のプロジェクトページ](/projects/mirror-howl) にまとめています。

```app-card
mirror-howl
```

![Mac 上の Mirror Howl のデバイス一覧:画面を共有中のペアリング済み iPhone、接続済みの iPad、realme narzo N53 の Android スマホ 2 台(1 台は未接続、もう 1 台は画面を共有して表示中)。それぞれに Webcam スイッチ、Start または Stop Sharing、Open があり、上部に Pair New Device と設定の歯車があります。](https://cdn.prosamik.com/portfolio/projects/mirror-howl/mac-device-list.webp)

![図:ワンクリック接続。Connect、Test、Remove、New Token がある Settings の Agent から、5 つのツールにつながります。Claude Code:claude mcp add --transport http --scope user を実行。Codex:~/.codex/config.toml に url と http_headers を持つ [mcp_servers.mirror-howl] テーブル。Cursor:~/.cursor/mcp.json に mcpServers、url、headers。VS Code:User/mcp.json に servers、type http、url、headers。Claude Desktop:claude_desktop_config.json に stdio 経由の npx mcp-remote ブリッジ。書き込みはすべて安全です。ほかのサーバーやキーは残し、.mirror-howl-backup を保存し、ファイルはモード 600 でアトミックに置き換え、コメント付きの JSON には決して書き込みません。Test は保存された URL とトークンで initialize と tools/list を実行します。](https://cdn.prosamik.com/blogs/add-mcp-server-cursor-claude-code-codex-vscode/one-click-connect-flow-20261212.webp)

## 結論から

Bearer トークン付きのリモート(HTTP)MCP サーバーは、各ツールに次のように追加します。`my-server`、URL、`<token>` は置き換えてください。

**Cursor**、`~/.cursor/mcp.json`:

```json
{
  "mcpServers": {
    "my-server": {
      "url": "http://127.0.0.1:48300/mcp",
      "headers": { "Authorization": "Bearer <token>" }
    }
  }
}
```

**VS Code**、ユーザーの `mcp.json`(コマンドパレットで **MCP: Open User Configuration**):

```json
{
  "servers": {
    "my-server": {
      "type": "http",
      "url": "http://127.0.0.1:48300/mcp",
      "headers": { "Authorization": "Bearer <token>" }
    }
  }
}
```

**Codex**、`~/.codex/config.toml`:

```toml
[mcp_servers.my-server]
url = "http://127.0.0.1:48300/mcp"
http_headers = { Authorization = "Bearer <token>" }
```

**Claude Code**、CLI から(user スコープ = 全プロジェクト):

```bash
claude mcp add --transport http --scope user my-server http://127.0.0.1:48300/mcp --header "Authorization: Bearer <token>"
```

**Claude Desktop**、`~/Library/Application Support/Claude/claude_desktop_config.json`、`mcp-remote` ブリッジ経由:

```json
{
  "mcpServers": {
    "my-server": {
      "command": "npx",
      "args": ["-y", "mcp-remote", "http://127.0.0.1:48300/mcp", "--header", "Authorization:${MY_SERVER_AUTH}"],
      "env": { "MY_SERVER_AUTH": "Bearer <token>" }
    }
  }
}
```

あとはツールを再起動するか再読み込みします(ツールごとの詳細は後述)。

## 使った環境

| 項目 | 内容 |
|---|---|
| Mac | MacBook Air(Mac14,2)、macOS 27.2.1 |
| アプリ | Mirror Howl 0.4.0、MCP サーバーは `http://127.0.0.1:48300/mcp` |
| Claude Code | 2.1.346(Connect ボタンで接続) |
| ほかのツール | この Mac では Codex、Claude Desktop、Cursor、VS Code の行は Not connected。形式はコード、そのユニットテスト、各ツールのドキュメントによるもの |
| プレースホルダー | `<token>`、`my-server`、`MY_SERVER_AUTH` |

この Mac では Cursor、VS Code、Codex、Claude Desktop の Connect は押していません。押すと自分の設定ファイルが書き換わるからです。以下の挙動は、ソースコードと `AgentClientsTests.swift` のユニットテスト(一時的なホームフォルダに対して実行)にもとづいています。

## 各ツールが MCP サーバーを保存している場所

| ツール | ファイル(macOS) | トップレベルのキー | リモートサーバーのエントリ | 再読み込み |
|---|---|---|---|---|
| Cursor | `~/.cursor/mcp.json`(グローバル)、`.cursor/mcp.json`(プロジェクト) | `mcpServers` | `url`、必要なら `headers` | Settings の MCP。オフならそこでオンにする |
| VS Code | ユーザーの `mcp.json`(MCP: Open User Configuration)、`.vscode/mcp.json`(ワークスペース) | `servers` | `type: "http"`、`url`、必要なら `headers` | MCP: List Servers で起動する |
| Codex | `~/.codex/config.toml`(または `$CODEX_HOME/config.toml`) | `[mcp_servers.<name>]` テーブル | `url` と、`http_headers` または `bearer_token_env_var` | 新しいセッション。`/mcp` に表示される |
| Claude Code | `~/.claude.json`(local と user スコープ)、`.mcp.json`(project スコープ) | `claude mcp` が管理 | `--transport http <name> <url> --header` | 新しいセッション。`/mcp` に表示される |
| Claude Desktop | `~/Library/Application Support/Claude/claude_desktop_config.json` | `mcpServers` | コマンド(stdio)。リモートサーバーは `mcp-remote` などのブリッジ経由 | 終了して開き直す |

ボタンの動きを各ツールに合わせるための、ドキュメントからのメモです。

- **Cursor**:どこでもツールを使いたいならホームフォルダに `~/.cursor/mcp.json` を、プロジェクト単位なら `.cursor/mcp.json` を作るよう書かれています。リモートサーバーは `url` と、必要なら `headers` オブジェクトを使います。
- **VS Code**:エディタが管理する形式は `"servers"` で、`"type": "http"`、`"url"`、必要なら `"headers"` を持ちます。**MCP: Open User Configuration** でプロファイルの `mcp.json` が開きます。Mac のデフォルトプロファイルなら `~/Library/Application Support/Code/User/mcp.json` で、Mirror Howl もここに書き込みます。VS Code の MCP ドキュメントは変化が速く、現在のリファレンスには Copilot 向けの新しい設定ファイル(`mcpServers` を使う `~/.copilot/mcp-config.json` と `.mcp.json`)も載っていて、`.vscode/mcp.json` を読むローカルのハーネスは新しい Copilot の構成では非推奨とされています。リリース前に最新のリファレンスを確認してください。
- **Codex**:サーバーはそれぞれ `[mcp_servers.<server-name>]` テーブルです。Streamable HTTP のサーバーには `url` が必要です。`bearer_token_env_var` には `Authorization` の Bearer トークンを入れた環境変数の名前を、`http_headers` には固定のヘッダー値を書きます。`CODEX_HOME` でフォルダごと移動できます。コマンドラインからは `codex mcp add <name> --url <url>` で追加できます。
- **Claude Code**:`claude mcp add --transport http <name> <url> --header "Authorization: Bearer ..."` です。local スコープ(デフォルト)と user スコープは `~/.claude.json` に、project スコープはプロジェクトの `.mcp.json` に保存されます。スコープについては [claude mcp add とスコープ](/blogs/claude-mcp-add-claude-code-scopes) で詳しく書きました。
- **Claude Desktop**:設定ファイルは `~/Library/Application Support/Claude/claude_desktop_config.json`(Settings、Developer、Edit Config)で、`mcpServers` のエントリはローカルのコマンドを起動します。リモートサーバーには、stdio と HTTP をつなぐ `mcp-remote` パッケージを使います。その README では、ヘッダーを環境変数に入れ、コロンの前後にスペースを入れない形(`"Authorization:${AUTH_HEADER}"`)にしています。`npx` を起動するときに `args` 内のスペースをエスケープしないクライアントがあるためです。

Codex をもっと詳しく知りたい場合は [Codex の MCP サーバー設定](/blogs/codex-mcp-server-setup) を見てください。

## Connect ボタンの見た目

Mirror Howl の Settings の Agent ペインには 5 つのツールが並び、それぞれに状態とボタンが 1 つあります。未接続なら **Connect**、接続済みなら **Test** と **Remove**、保存されたトークンが古ければ **Update** です。

![Mirror Howl の Settings の Agent ペイン:MCP サーバーは http://127.0.0.1:48300/mcp で Running。Connect AI tools の下に、Connected の Claude Code と Test、Remove ボタン、Not connected の Codex、Claude Desktop、Cursor、VS Code と Connect ボタン。Connect はこのサーバーとトークンをツール自身の設定に書き込み、ほかの内容はすべて残し、ファイルの隣にバックアップ(.mirror-howl-backup)を保存すること、New Token は接続済みのツールをすべて更新することを説明する注記があります。](https://cdn.prosamik.com/blogs/add-mcp-server-cursor-claude-code-codex-vscode/agent-settings-connect-20261212.webp)

行の状態は、ツールごとに 1 回のステータスチェックで決まります。

| 状態 | 意味 | ボタン |
|---|---|---|
| Connected | このサーバーのエントリがあり、トークンも最新 | Test、Remove |
| Connected, needs the new token | エントリはあるがトークンが古い | Update、Remove |
| Not connected | ツールはインストール済みで、エントリがない | Connect |
| Not installed | アプリ、CLI、設定フォルダが見つからない | Connect(Claude Code は CLI がなければ無効) |
| Config not readable | ファイルにコメントがあるか、正しい JSON ではない | ボタンなし、エラーを表示 |

「インストール済み」の判定はツールごとです。Claude Code は `claude` CLI、Codex は `codex`、`Codex.app`、`~/.codex`、Claude Desktop は `Claude.app` かその Application Support フォルダ、Cursor は `Cursor.app` か `~/.cursor`、VS Code は `Visual Studio Code.app` か `~/Library/Application Support/Code` を見ます。

## ルール 1:「自分の」エントリを名前かアドレスで見つける

ユーザーは自分で決めた名前でサーバーを手動追加します。ボタンが `my-server` しか探さないと、同じ URL を指すユーザーの `phone` エントリの隣に、2 つ目のエントリを追加してしまいます。Mirror Howl は、名前が既知の名前のどれかであるか、エントリのテキストがローカルのアドレスを指していれば(ループバックの書き方は問わず)、自分のエントリとみなします。

```swift
public static let knownNames = ["mirror-howl", "mirror_howl", "mirrorhowl"]

func pointsHere(_ text: String) -> Bool {
    guard let port = URL(string: url)?.port else { return false }
    return ["127.0.0.1:\(port)/mcp", "localhost:\(port)/mcp", "[::1]:\(port)/mcp"].contains { text.contains($0) }
}

func ours(name: String, text: String) -> Bool { Self.knownNames.contains(name) || pointsHere(text) }
```

Connect では、最初に一致したエントリが名前をそのまま残して新しい URL とトークンを受け取り、重複は削除されます。ユニットテスト `anEntryUnderAnotherNameIsUpdatedNotDuplicated` は、`phone`(localhost、古いトークン)と `mirror_howl` の 2 つのエントリから始まり、最新のトークンを持つ `phone` 1 つだけで終わります。

「Connected, needs the new token」も同じチェックで判定します。エントリが最新とみなされるのは、そのテキストに現在のトークンが含まれているときだけです。

## ルール 2:マージし、順序を保ち、数値は書かれたまま残す

設定ファイルはユーザーのものです。ボタンが変えるのはエントリ 1 つだけにして、ほかのバイトはできる限りそのままにします。Mirror Howl の `ConfigJSON` は、そのための小さな JSON 型です。

- オブジェクトはキーの順序を保ちます(辞書ではなくペアの配列)。
- 数値は元のテキストのまま保つので、`1.50` は `1.50`、`1e3` は `1e3` のままです。
- 厳密な JSON です。コメント付きのファイル(JSONC)は読まないので、書き換えることもありません。
- 出力は、これらのツールと同じくスペース 2 つでインデントし、最後に改行を入れます。

ユニットテスト `cursorKeepsOtherServersAndSettingsInOrder` は、この `~/.cursor/mcp.json` から始まります。

```json
{
  "theme": "dark",
  "mcpServers": {
    "other": { "command": "node", "args": ["x.js"], "timeout": 1.50 }
  },
  "zeta": 1e3
}
```

Connect のあとも、トップレベルのキーは `theme`、`mcpServers`、`zeta` の順のままで、サーバーは `other`、`mirror-howl` の順に並び、`"timeout": 1.50` と `"zeta": 1e3` も変わりません。ファイルは Apple 純正の `JSONSerialization` でも問題なくパースできます。Remove のあとは、`mcpServers` に `other` だけが残ります。

Codex では同じ考え方を TOML に当てはめます。Mirror Howl はファイル全体をパースしません。`[mcp_servers.NAME]` テーブル(と `[mcp_servers.NAME.env]` のようなサブテーブル)を行の範囲として見つけ、そこだけを触ります。テスト `codexTomlKeepsEverythingElse` はこのファイルを使います。

```toml
model = "gpt-5"

[mcp_servers.other]
command = "npx"
args = ["-y", "thing"]

[mcp_servers.other.env]
KEY = "x"

[profiles.fast]
model = "mini"
```

Connect はこのブロックを末尾に追加し、それより上はまったく触りません(新しいファイルが元のテキストで始まることをテストで確認しています)。

```toml
[mcp_servers.mirror-howl]
url = "http://127.0.0.1:48300/mcp"
http_headers = { Authorization = "Bearer <token>" }
```

新しいトークンは 2 つ目のブロックを足すのではなく既存のブロックを置き換え、Remove すると元のファイルに最後の改行が付いた状態に戻ります。

## ルール 3:バックアップし、アトミックに書き、パーミッションを保つ

書き込みはすべて 1 つの関数を通ります。

```swift
func write(_ text: String, to url: URL, existed: Bool) throws {
    let fm = FileManager.default
    let real = url.resolvingSymlinksInPath()
    try fm.createDirectory(at: real.deletingLastPathComponent(), withIntermediateDirectories: true)
    var permissions = 0o600
    if existed {
        let backup = URL(fileURLWithPath: real.path + ".mirror-howl-backup")
        try? fm.removeItem(at: backup)
        try fm.copyItem(at: real, to: backup)
        if let p = (try? fm.attributesOfItem(atPath: real.path))?[.posixPermissions] as? Int { permissions = p }
    }
    try Data(text.utf8).write(to: real, options: .atomic)
    try fm.setAttributes([.posixPermissions: permissions], ofItemAtPath: real.path)
}
```

それぞれの行が防いでいること:

- **シンボリックリンクの設定ファイル**(dotfiles リポジトリなど)はリンク先に書き込むので、リンクが残ります。
- **ファイルの隣のバックアップ**(`mcp.json.mirror-howl-backup`)があれば、ユーザーが手で元に戻せます。
- **アトミックな置き換え**なので、クラッシュしても中途半端なファイルが残りません。
- **パーミッション:** 既存のファイルはモードを保ちます。新しいファイルはトークンを含むので `0600`(所有者だけが読める)です。テスト `vsCodeUsesServersWithTypeHTTP` で、新しいファイルのモードが `0o600` であることを確認しています。

## ルール 4:読めないものは触らない

VS Code のユーザーは `mcp.json` にコメントを残していることがよくありますし、Cursor の設定も手で編集できます。パーサーがコメントを捨ててしまえば、ユーザーのメモを消したことになります。Mirror Howl は書き込みを拒否します。

```text
~/Library/Application Support/Code/User/mcp.json has comments or is not valid JSON, so Mirror Howl left it unchanged. Add the entry by hand (below).
```

行には「Config not readable」と表示され、Set up by hand のセクションに貼り付けるべき JSON がそのまま出ます。テスト `aFileWithCommentsIsNeverWritten` で、ファイルが 1 バイトも変わっていないこと、バックアップが作られていないことを確認しています。

## ルール 5:ファイルはツール自身の CLI に任せる

Claude Code は `~/.claude.json` に MCP サーバー以外にも多くの情報を入れていて、動作中にこのファイルを書き換えます。そのため Mirror Howl はこのファイルに直接書き込みません。Connect は、まず `claude mcp remove <name> --scope user` で user スコープにある自分のエントリを消し、それから次を実行します。

```bash
claude mcp add --transport http --scope user mirror-howl http://127.0.0.1:48300/mcp --header "Authorization: Bearer <token>"
```

Remove は `claude mcp remove mirror-howl --scope user` を実行します。状態の表示には引き続き `~/.claude.json` を読みます。CLI はログインシェルの `PATH`(Finder から開いたアプリには渡されません)と、`~/.local/bin`、`~/.claude/local`、`/opt/homebrew/bin`、`/usr/local/bin` といったよくあるインストール先から探します。`claude` がなければ行は Not installed になり、Connect は無効になります。私の Mac で Connect したあとの結果です。

```bash
claude mcp list
```

```text
mirror-howl: http://127.0.0.1:48300/mcp (HTTP) - ✔ Connected
```

## ルール 6:Claude Desktop にはブリッジが必要

Claude Desktop はローカルのサーバーをコマンドとして起動するので、HTTP サーバーには stdio のブリッジが必要です。Mirror Howl は `mcp-remote` のエントリを書き込みます。見つけた `npx` をフルパスで書き、ヘッダーは環境変数に入れ、`mcp-remote` のドキュメントどおりコロンのあとにスペースを入れません。

```json
"mirror-howl": {
  "command": "/opt/homebrew/bin/npx",
  "args": ["-y", "mcp-remote", "http://127.0.0.1:48300/mcp", "--header", "Authorization:${MIRROR_HOWL_AUTH}"],
  "env": { "MIRROR_HOWL_AUTH": "Bearer <token>" }
}
```

`npx` が見つからない場合、行には「Claude Desktop starts the connection with Node.js (npx), which was not found. Install Node.js first.」(Claude Desktop は Node.js(npx)で接続を開始しますが、見つかりませんでした。先に Node.js をインストールしてください)という警告が出ます。Connect のあと、ユーザーは Claude Desktop を終了して開き直す必要があります。

## ルール 7:保存した内容を使い、本物のハンドシェイクでテストする

緑の「Connected」が証明しているのは、ファイルが書き込まれたことだけです。**Test** は、ツール自身の設定から URL と `Authorization` ヘッダーを読み戻し(Codex は TOML テーブル、Claude Desktop は `mcp-remote` の args と env、それ以外は `url` と `headers`)、ツールが実際にやるのと同じことをします。

1. プロトコルバージョン `2025-06-18`、クライアント名 `mirror-howl-connection-test` で `initialize`。
2. `tools/list` を呼んでツールの数を数える。

表示されるメッセージは具体的です。

- 「Works: Claude Code can use 29 Mirror Howl tools.」(動作中:Claude Code は Mirror Howl のツールを 29 個使えます)
- 「The saved token is old. Click Update to save the current one.」(保存されたトークンが古いので Update で更新、HTTP 401 または 403 のとき)
- 「Mirror Howl did not answer at http://127.0.0.1:48300/mcp. If the port changed, click Update.」(応答なし。ポートが変わったなら Update)
- 「Node.js is missing, so Claude Desktop cannot start the connection. Install Node.js, then test again.」(Node.js がないので接続できない)
- 「Not connected yet. Click Connect first.」(まだ未接続。先に Connect)

私の Mac で Test を押したときの表示がこれです。サーバー側のステータス行もテスト用クライアントに気づいていて、「mirror-howl-connection-test connected, last tool: launch_app」と出ています。

![Claude Code の Test を押したあとの Mirror Howl の Settings の Agent ペイン:サーバーの行に mirror-howl-connection-test connected, last tool launch_app と表示され、Claude Code の Connected の下に Works: Claude Code can use 29 Mirror Howl tools というメッセージがあります。](https://cdn.prosamik.com/blogs/add-mcp-server-cursor-claude-code-codex-vscode/agent-settings-test-works-20261212.webp)

同じ確認は `curl` で手動でもできます。トークンなしだと、サーバーは 401 を返し、トークンの場所をメッセージで教えてくれます。

```text
HTTP/1.1 401 Unauthorized
Content-Type: application/json

{"error":"Missing or wrong token. Copy it from Mirror Howl on the Mac (Agent panel)."}
```

## ルール 8:トークンはすべての場所でローテーションする

ユーザーが **New Token** を押すと(またはポートが変わると)、古い値で接続していたツールはすべて新しい値で接続し直され、行には「Updated with the new token.」(新しいトークンで更新しました)と表示されます。これがないと、漏れたトークンを差し替えた瞬間に、すべてのエージェントが黙って動かなくなります。テスト `codexTomlKeepsEverythingElse` で、ローテーションしたトークンが Codex のブロックを 2 つに増やさず置き換えることを確認しています。

## ルール 9:「Set up by hand」を必ず用意する

5 つのツールのどれも使っていないユーザーもいれば、設定をリポジトリで管理している人もいます。ボタンの下の Set up by hand には、ピッカー(5 つのツールと「Other (stdio)」)と、貼り付けるべきテキストがそのまま表示されます。トークンは **Show Token** を押すまで画面上では `<token>` と隠され、**Copy** は常に本当の値をコピーします。stdio しか使えないクライアント向けには、リポジトリにある依存なしの Node プロキシを案内します。

```bash
claude mcp add mirror-howl -e MIRROR_HOWL_TOKEN=<token> -- node /path/to/mirror-howl/mcp/mirror-howl-mcp.mjs
```

README の [Connect an agent](https://github.com/proSamik/mirror-howl#8-connect-an-agent) にも、これらがすべて載っています。

## 自分で作るためのチェックリスト

1. ツールごとに、設定ファイルのパスを返す関数を 1 つ用意する。`CODEX_HOME` のような上書き設定にも従う。
2. ステータスチェック:インストール済みか、接続済みか(名前またはアドレスで)、最新か(トークンが一致するか)、読めるか。
3. Connect:読み込み、厳密にパースし、最初に一致したエントリを更新するか新しく追加し、重複を消し、バックアップ、アトミックな置き換え、安全なパーミッションで書き込む。
4. ファイルを CLI が管理しているツール(Claude Code)では CLI を使う。
5. Remove:自分のエントリはすべて消し、それ以外は何も消さない。
6. Test:保存した内容を読み戻し、`initialize`、`tools/list` を呼ぶ。
7. トークンやポートが変わったら、すべて接続し直す。
8. 一時的なホームフォルダに対するユニットテストを、全形式について書く。コメント付きのファイル、シンボリックリンク、重複エントリも含める。
9. それ以外のすべてのために、手動セットアップ用のテキストを用意する。

## トラブルシューティング

| エラーや症状 | 原因 | 対処 |
|---|---|---|
| `... has comments or is not valid JSON, so Mirror Howl left it unchanged. Add the entry by hand (below).` | 設定ファイルが JSONC か、構文エラーがある | Set up by hand のエントリを貼り付けるか、コメントを消す |
| `Claude Code is not installed on this Mac. Install it, then click Connect again.` | ログインの `PATH` にもよくあるフォルダにも `claude` がない | Claude Code をインストールして Refresh |
| `Claude Code could not add the server: ...` | CLI がエラーを返した | ターミナルで同じ `claude mcp add` を実行して全文を見る |
| `The saved token is old. Click Update to save the current one.` | トークンが差し替えられた | Update を押す |
| `Node.js is missing, so Claude Desktop cannot start the connection.` | `npx` がない | Node.js をインストールする |
| 行は Connected なのにツールにサーバーが出ない | ツールが再読み込みしていない | Claude Code や Codex は新しいセッション、Claude Desktop は開き直す、Cursor は Settings の MCP、VS Code は MCP: List Servers |
| `curl` で `{"error":"Missing or wrong token. ..."}` | `Authorization` ヘッダーがないか間違っている | Settings の Agent からトークンをコピーする |

## セキュリティ

- **設定ファイルにはトークンが入っています。** 新しいファイルは `0600` です。トークン入りの `mcp.json`、`.mcp.json`、`config.toml` はコミットしないでください。プロジェクトのファイルでは環境変数を使うほうが安全です(Codex なら `bearer_token_env_var`、ツールが対応していれば `${input:...}` や env の参照)。
- **ループバックのみ。** Mirror Howl のサーバーは `127.0.0.1` で待ち受けます。ネットワーク上のサーバー向けの Connect ボタンなら、HTTPS とスコープを絞ったトークンを使うべきです。
- **バックアップを取り、ユーザーに伝える。** 一覧の下の注記で、Connect が何をどこに書き込み、バックアップがどこにあるかを正確に説明しています。
- **漏れたらローテーション。** New Token なら、接続済みのツールをワンクリックですべて更新できます。

## AI エージェントに任せる場合

エージェントはこうしたファイルの編集が得意ですが、壊すのも得意です。安全なやり方を指示しましょう。

- 「`~/.cursor/mcp.json` に書き込む前に diff を見せて。ほかのサーバーとキーはすべて残して」
- 「ファイルにコメントがあったら止めて、貼り付けるエントリを教えて」
- 「トークンはプロジェクトのファイルではなく環境変数に入れて」
- トークンそのものはチャットに貼らないでください。アプリか CLI に書き込ませます。

```text
Add my MCP server to Cursor and Codex without changing anything else:
- URL http://127.0.0.1:48300/mcp, token in the environment variable MY_SERVER_TOKEN.
- Cursor: ~/.cursor/mcp.json, key mcpServers, name my-server, url plus headers.
- Codex: ~/.codex/config.toml, table [mcp_servers.my-server] with url and bearer_token_env_var = "MY_SERVER_TOKEN".
Back up each file first, show me the diff, and write only after I say yes.
```

## よくある質問

### Cursor に MCP サーバーを追加するにはどうすればいいですか?

全プロジェクト用なら `~/.cursor/mcp.json`、1 つのプロジェクトなら `.cursor/mcp.json` の `"mcpServers"` の下にエントリを追加します。リモートサーバーには `"url"` が必要で、トークンを使うなら `"headers": {"Authorization": "Bearer <token>"}` も書きます。そのあと Cursor の MCP 設定で確認します。

### Mac での VS Code の mcp.json はどこにありますか?

コマンドパレットの MCP: Open User Configuration で開けます。デフォルトプロファイルなら `~/Library/Application Support/Code/User/mcp.json` です。ワークスペースのサーバーは `.vscode/mcp.json` に書きます。VS Code はキーに `servers` を使い、リモートサーバーには `"type": "http"` を指定します。

### Codex に HTTP の MCP サーバーを追加するにはどうすればいいですか?

`~/.codex/config.toml` に `url` を持つ `[mcp_servers.<name>]` テーブルを追加し、トークンには `bearer_token_env_var` か `http_headers` を使います。`codex mcp add <name> --url <url>` を実行する方法もあります。

### ~/.claude.json に直接書き込めばいいのではないですか?

このファイルは Claude Code が管理していて、MCP サーバー以外にも多くの情報が入っています。`claude mcp add --scope user` と `claude mcp remove` を使い、ファイルは状態を表示するために読むだけにします。

### Claude Desktop は設定ファイルでリモート MCP サーバーに対応していますか?

設定ファイルが起動するのはローカルのコマンドです。そこから HTTP サーバーにつなぐには、`npx` で起動する `mcp-remote` のようなブリッジを使い、ヘッダーは環境変数経由で渡します。

### ユーザーの設定を壊さないためにはどうすればいいですか?

厳密にパースしてコメント付きのファイルは拒否し、自分のエントリだけを変え、キーの順序と数値のテキストを保ち、古いファイルをバックアップし、アトミックに置き換えてパーミッションを保ちます。そのうえで、本物の `initialize` と `tools/list` でテストします。

## 次のステップ

Mirror Howl の MCP サーバーの全体像は [モバイル MCP サーバーとは?](/blogs/what-is-mobile-mcp-server) で紹介しています。アプリは [最新リリース](https://github.com/proSamik/mirror-howl/releases/latest) か [プロジェクトページ](/projects/mirror-howl) から入手できます。ツールごとに詳しく知りたい場合は、[claude mcp add とスコープ](/blogs/claude-mcp-add-claude-code-scopes) と [Codex の MCP サーバー設定](/blogs/codex-mcp-server-setup) を読んでください。

Connect ボタンの短いデモを作るなら、[Subclip](subclip:inline-demo-recording) が画面収録をクリップに仕上げてくれる macOS アプリ付きの AI 動画エディタです。MCP サーバーのセットアップ手順をドキュメントにするなら、[Rankizz](rankizz:inline-guide-tracking) で「add mcp server to cursor」のような検索語で順位が取れているか、AI 検索に引用されているかを追跡できます。
