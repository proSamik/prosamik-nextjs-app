---
title: claude mcp add で Claude Code に MCP サーバーを追加する方法(スコープ・環境変数・ヘッダー)
seoTitle: Claude Code に MCP サーバーを追加する方法(claude mcp add)
description: claude mcp add で stdio と HTTP の MCP サーバーを追加する手順です。local・project・user の違い、-e の環境変数、--header のトークン、/mcp での確認、<token> の落とし穴まで解説します。
category: MCP サーバー
publishedAt: 2026-12-01T02:10:33+05:30
updatedAt: 2026-12-01T02:10:33+05:30
order: 109
readTime: 14 min
primaryKeyword: claude mcp add
keywords: [claude mcp add, claude code mcp 追加, claude code mcp スコープ, claude mcp add user, claude mcp add 環境変数, claude mcp add header, mcp.json claude code, claude code mcp 表示されない, claude mcp list, mcp サーバー cursor codex grok]
related: [codex-mcp-server-setup, swift-ios-app-mcp-server-wifi, deploy-mcp-server-nextjs-coolify, figma-mcp-server-linux-vps-headless]
subclipBlurb: Subclip の iPhone 向け AI ビデオエディタには MCP サーバーが入っています。claude mcp add を 1 行実行するだけで、Claude Code が iPhone 上の動画プロジェクトを編集してくれて、その様子を手元で見られます。
rankizzBlurb: Rankizz は、MCP や Claude Code のハウツー記事が Google で上位に出ているか、AI 検索に引用されているかを追跡します。Web アプリ、REST API、MCP サーバーが使えます。
---

`claude mcp add` を使うと、MCP サーバーを 1 行で Claude Code に登録できます。この記事を読めば、3 つのスコープのどれを選ぶか、ローカルサーバーに環境変数を、リモートサーバーに Bearer トークンを渡す方法、サーバーが本当に読み込まれたかの確認方法がわかります。さらに、コピーしたセットアップ行に `<token>` が残っていると、Claude Code が動く前に失敗する理由も説明します。

ここに書いたのは、iPhone 用の動画エディタを作りながら、同じサーバーを何度も Claude Code に追加してきた経験です。最初は環境変数 2 つを渡す Node の stdio ブリッジ、あとからアプリ自体に組み込んだ HTTP サーバーでした。途中で定番のミスを 2 つとも踏んだので、「最初にハマったこと」の節にまとめています。コマンドは macOS 上の Claude Code 2.1 で、`claude mcp add --help` と照らして確認しました。

![図:claude mcp add は、サーバーを 3 つのスコープのどれかに書き込みます。local は -s フラグなしのデフォルトで、現在のフォルダのパスの下で ~/.claude.json に保存され、そのフォルダで Claude Code を起動したときだけ読み込まれます。project は -s project で、リポジトリ直下の .mcp.json に保存され、git で共有されて、各自が一度だけ承認します。user は -s user で、~/.claude.json のトップレベルに保存され、どのフォルダでも読み込まれます。そのあと新しい Claude Code セッションを開始して、/mcp で確認します。](https://cdn.prosamik.com/blogs/claude-mcp-add-claude-code-scopes/claude-mcp-scopes-20261201.webp)

## 先に結論

1. ローカルのプログラム(stdio)の場合:`claude mcp add -s user my-server -e API_KEY=<value> -- node /path/to/server.js`
2. リモートサーバー(HTTP)の場合:`claude mcp add -s user --transport http my-server https://mcp.example.com/mcp --header "Authorization: Bearer <value>"`
3. Enter を押す前に、`<...>` のプレースホルダーをすべて置き換えてください。zsh や bash では `<` は「ファイルから読み込む」という意味になります。
4. 新しい Claude Code セッションを開始して `/mcp` を実行すると、サーバーが接続済みになっていて、ツールの一覧も見られます。
5. 自分用のツールをどこでも使いたいなら `-s user`、チームのサーバーなら `-s project` で `.mcp.json` に入れます。デフォルトの local スコープは、1 つのフォルダ専用のサーバーにだけ使いましょう。

## 検証した環境

| 項目 | 内容 |
|---|---|
| Claude Code | 2.1(CLI)、macOS、zsh |
| サーバー 1 | 依存パッケージなしの Node 製 stdio MCP ブリッジ。環境変数 2 つ(アドレスとトークン)で設定 |
| サーバー 2 | iPhone アプリに組み込んだ MCP サーバー。`http://<phone-ip>:48081/mcp` で Streamable HTTP、Bearer トークン付き |
| サーバー 2 で試した他のクライアント | Codex CLI、Cursor CLI(`cursor-agent`)、Grok CLI |
| この記事のプレースホルダー | `my-server`、`<token>`、`<phone-ip>`、`mcp.example.com`、`/path/to/server.js` |

## コマンドを 1 つずつ見る

`claude mcp add --help` で出てくる形は次のとおりです。

```text
claude mcp add [options] <name> <commandOrUrl> [args...]
```

| 部分 | 役割 |
|---|---|
| `<name>` | `/mcp` に表示される名前で、ツール名の接頭辞にもなります(`mcp__my-server__list_projects`) |
| `<commandOrUrl>` | 起動するプログラム(stdio)、またはサーバーの URL(HTTP か SSE) |
| `[args...]` | プログラムに渡す引数。Claude Code 自身のフラグと間違われないよう、前に `--` を置きます |
| `-t, --transport` | `stdio`(デフォルト)、`http`、`sse` |
| `-s, --scope` | `local`(デフォルト)、`project`、`user` |
| `-e, --env KEY=value` | stdio サーバー用の環境変数。複数ならくり返します |
| `-H, --header "Name: value"` | HTTP / SSE サーバー用のヘッダー。複数ならくり返します |
| `--client-id`、`--client-secret`、`--callback-port` | 事前登録したクライアントが必要な OAuth サーバー向け |

次の 2 つを習慣にすると、ほとんどの取り違えを防げます。`add` のすぐ後ろに名前を置くことと、サーバー自身のコマンドの前に `--` を置くことです。`-e` や `-H` は値を複数受け取るので、その後ろに書いた名前が「値の 1 つ」として読まれてしまうことがあります。`claude mcp add my-server -e A=1 -e B=2 -- node server.js` と書けば、各部分が Claude Code の期待する場所に収まります。

## ステップ 1:環境変数つきでローカル(stdio)サーバーを追加する

stdio サーバーは、Claude Code が起動して stdin / stdout でやり取りするプログラムです。設定は環境変数で渡し、1 つにつき `-e` を 1 回書きます。

```bash
claude mcp add -s user my-server \
  -e MY_SERVER_URL=http://<phone-ip>:48081 \
  -e MY_SERVER_TOKEN=<token> \
  -- node /path/to/server.js
```

`Added stdio MCP server my-server with command: node /path/to/server.js to user config` のような行が出れば成功です。最後の言葉でスコープがわかります。`local config` とプロジェクトのフォルダ名が出ていたら、デフォルトの local スコープになっています(ステップ 3 を参照)。

スクリプトは絶対パスで指定してください。Claude Code は、セッションを開いているフォルダからサーバーを起動するので、`./server.js` では 1 か所でしか動きません。

## ステップ 2:ヘッダーつきでリモート(HTTP)サーバーを追加する

リモートサーバーはすでにどこかで動いているので、コマンドの代わりに URL を渡します。API キーを使うサーバーの多くは、`Authorization` ヘッダーを期待します。

```bash
claude mcp add -s user --transport http my-server http://<phone-ip>:48081/mcp \
  --header "Authorization: Bearer <token>"
```

これは、私の iPhone アプリのセットアップ画面に出てくる行で、実際のアドレスとトークンが埋め込まれています。ステップ 1 の stdio ブリッジの代わりになるので、Node もディスク上のファイルも要りません。1 行で済みます。

ヘッダーにはスペースが入っているので、全体をクォートで囲んでください。OAuth のサーバーでは、ヘッダーは付けません。Claude Code には認証が必要なサーバーとして表示されるので、`/mcp` からサインインします(`claude mcp login my-server` でも可)。

JSON をそのまま貼りたいなら、`claude mcp add-json` が設定ファイルと同じ形を受け付けます。

```bash
claude mcp add-json -s user my-server '{"type":"http","url":"https://mcp.example.com/mcp","headers":{"Authorization":"Bearer <token>"}}'
```

## ステップ 3:スコープを正しく選ぶ

スコープによって、サーバーがどの設定ファイルに入り、どこで読み込まれるかが決まります。私が一番驚いたのがここでした。

| スコープ | フラグ | 保存先 | 読み込まれるとき | 向いている用途 |
|---|---|---|---|---|
| Local | なし(デフォルト)、または `-s local` | `~/.claude.json` の、現在のフォルダのパスの下 | そのフォルダぴったりで Claude Code を起動したとき | 1 つのプロジェクトでしか意味がないサーバー。自分専用のトークンを使うもの |
| Project | `-s project` | リポジトリ直下の `.mcp.json` | 誰かがリポジトリを開いて、一度承認したとき | リポジトリの全員に使ってほしいチーム用サーバー |
| User | `-s user` | `~/.claude.json` のトップレベル | 自分のマシンで開くすべての Claude Code セッション | 自分用のツール。スマホのブリッジ、Figma、どこでも使うデータベースなど |

ルールというより経験からのおすすめですが、個人用のツールは `-s user`、チーム用は `-s project` にしましょう。デフォルトの local スコープは、意図して使うときだけにしてください。`-s` を付けずに追加したサーバーは、別のフォルダで Claude Code を起動した途端に「消えた」ように見えます。

**project スコープとシークレット。** `.mcp.json` は git に入るので、トークンは絶対に書かないでください。Claude Code は `.mcp.json` の中の環境変数を展開してくれます。ファイルには `"Authorization": "Bearer ${MY_SERVER_TOKEN}"` と書いておき、各自が自分のシェルで `MY_SERVER_TOKEN` を設定します。また、project のサーバーは、接続する前に各自の承認が求められます。承認するまでは、`claude mcp list` で承認待ちと表示されます。

## ステップ 4:新しいセッションを開始して読み込みを確認する

MCP サーバーは、Claude Code のセッション開始時に読み込まれます。起動中のセッションの中や、別のターミナルから追加したサーバーは、そのセッションには反映されません。新しいセッションを開始して(`/exit` してから `claude` を実行し直してもかまいません)、次を入力してください。

```text
/mcp
```

サーバーが接続済みの状態で、ツール数とともに表示されるはずです。普通のターミナルからなら、次の 2 つのコマンドでも同じことがわかります。

```bash
claude mcp list            # every server, health-checked
claude mcp get my-server   # scope, status, type, command or URL
```

次は、私が使っている Figma MCP サーバーに対して実行した `claude mcp get` の実際の出力です(パスは短縮しています)。

```text
TalkToFigma:
  Scope: User config (available in all your projects)
  Status: ✔ Connected
  Type: stdio
  Command: bun
  Args: run /path/to/claude-code-figma-free-mcp-server-plugin/dist/server.js
  Environment:

To remove this server, run: claude mcp remove TalkToFigma -s user
```

ここでの「Connected」は、MCP サーバーのプロセスが起動したことしか意味しません。このサーバーはリレー経由で Figma プラグインと通信していて、そのプラグインが固まっていたため、どのツール呼び出しもタイムアウトしました。サーバーが接続済みなのにツールが失敗するときは、サーバー自身が依存しているものを調べましょう。

## ステップ 5:サーバーを変更・削除する

編集用のコマンドはありません。サーバーを削除して、新しい値でもう一度追加します。

```bash
claude mcp remove my-server -s local   # leave out -s to remove it from whichever scope has it
claude mcp add -s user my-server ...
```

同じ名前が 2 つのスコープにあるときは、範囲の狭いほうが優先されます。local、project、user の順です。この仕組みのおかげで、特定のフォルダだけ、チームのサーバーを自分のトークンで上書きできます。逆に、古い local のコピーが、直したばかりの user スコープのサーバーを隠してしまうこともあるので、変更したあとは `claude mcp get my-server` で確認しましょう。

## 最初にハマったこと

スマホの MCP サーバーを初めて追加したときに起きた 2 つの失敗を、起きた順に紹介します。

| 症状 | 原因 | 対処 |
|---|---|---|
| `(eval):1: no such file or directory: token` と出て、何も追加されない | `-e MY_SERVER_TOKEN=<token>` というプレースホルダーのまま、セットアップ行を貼り付けた。Claude Code が動く前に、シェルが `<token>` を「`token` というファイルを stdin に送る」と解釈した。 | プレースホルダーを本物の値に置き換える。値に `<` や `>` が本当に含まれるなら、シングルクォートで囲む。 |
| `Added stdio MCP server ... to local config` と出たのに、別のフォルダではツールがない | `-s` を付けなかったので、たまたまいたフォルダの local スコープに入った | `claude mcp remove my-server` で消して、`-s user` を付けて追加し直す |
| 追加した直後なのに、ツールがまだ出ない | 起動中のセッションが、サーバーを追加する前に始まっていた | 新しい Claude Code セッションを開始して、`/mcp` を確認する |

1 つ目は、ガイドや README、アプリがアングルブラケット付きのセットアップコマンドを見せてくるたびに、誰でも踏む可能性があります。ドキュメントならプレースホルダーでかまいません。でもアプリのセットアップ画面なら、本物の値を埋め込んで、コピーボタンを付けるべきです。私のアプリもそう直しました。

## 同じサーバーを Codex、Cursor、Grok にも追加する

サーバーが Streamable HTTP に対応していれば、主要なエージェント CLI はどれも使えますが、設定の書き方はそれぞれ違います。同じスマホのサーバーで 4 つとも試しました。

| クライアント | 追加方法 |
|---|---|
| Claude Code | `claude mcp add -s user --transport http my-server <url> --header "Authorization: Bearer <token>"` |
| Codex CLI | `~/.codex/config.toml` に `[mcp_servers.my-server]` を書き、`url` と `http_headers = { Authorization = "Bearer <token>" }` を設定してから、Codex を再起動する |
| Cursor | `~/.cursor/mcp.json` に `mcpServers.my-server` を書き、`url` と `headers` を設定してから、一度承認する(`cursor-agent mcp enable my-server`) |
| Grok CLI | `grok mcp add my-server <url> --transport http -H "Authorization: Bearer <token>"` |

どれにも、スコープまわりの罠があります。Grok は、project スコープで追加したサーバーを、信頼していないフォルダの中で起動するのを拒否しました(「repo-local (project-scoped) server not started for an untrusted folder」)。Cursor は、有効化するまで「has not been approved」と表示し続けました。テストの全記録は [Swift アプリに MCP サーバーを組み込む記事](/blogs/swift-ios-app-mcp-server-wifi)に、Codex の設定オプションは [Codex CLI に MCP サーバーを追加する記事](/blogs/codex-mcp-server-setup)にあります。

## 設定ファイルを触らずにサーバーを試す

サーバーを作っているときは、テストのたびに `~/.claude.json` へ書き込みたくないですよね。Claude Code は、1 回の実行だけファイルからサーバーを読み込めます。

```bash
cat > mcp-test.json <<'EOF'
{ "mcpServers": { "my-server": { "type": "http", "url": "http://<phone-ip>:48081/mcp",
  "headers": { "Authorization": "Bearer <token>" } } } }
EOF
claude -p "Using only the my-server tools, call list_projects and tell me how many there are." \
  --mcp-config mcp-test.json --strict-mcp-config --allowedTools "mcp__my-server"
```

`--strict-mcp-config` は、ほかに設定されているサーバーをすべて無視します。`--allowedTools` は、ヘッドレス実行のために、このサーバーのツールだけを事前に承認します。終わったらファイルは消してください。トークンが入っています。

## トラブルシューティング

| 症状 | 原因 | 対処 |
|---|---|---|
| シェルから `no such file or directory: <word>` と出る | コマンドに `<placeholder>` が残っている | 本物の値に置き換えるか、シングルクォートで囲む |
| サーバーが 1 つのフォルダでしか動かない | local スコープで追加した | `-s user` を付けて追加し直す |
| `/mcp` にサーバーが出ない | 追加前にセッションが始まっていた。または、スコープかフォルダが違う | 新しいセッションを開始して、`claude mcp get my-server` でどこにあるか確認する |
| project のサーバーが承認待ちになる | `.mcp.json` のサーバーは、各自の承認が必要 | Claude Code に聞かれたときに承認する。または、`claude mcp reset-project-choices` で選択をリセットする |
| 接続済みなのに、どのツール呼び出しもタイムアウトする | サーバーは動いているが、その先のバックエンド(プラグイン、アプリ、デバイス)が応答していない | バックエンドを直す。私のスマホのサーバーなら、アプリを画面に表示したままにしておく |
| HTTP サーバーから `401` や「Missing or wrong token」と返る | `--header` のトークンが間違っているか、リセットされた | 削除して、今のトークンで追加し直す |
| コマンドを変えたのに、何も変わらない | `add` は上書きしない。範囲の狭いスコープにある古いコピーが優先される | `claude mcp remove my-server` で消して追加し直し、`claude mcp get` で確認する |

## セキュリティ

- **ヘッダーと `-e` の値は、パスワードと同じ扱いにしてください。** `~/.claude.json` に平文で保存されます。このファイルをコミットしたり、チャットやスクリーンショットに貼ったりしないでください。
- **`.mcp.json` にトークンは書かないでください。** `${VAR}` で参照して、変数は各自に設定してもらいます。
- **個人のトークンは user スコープに置きましょう。** project スコープのトークンは、`git add` 1 回で漏れてしまいます。
- **コミュニティ製のサーバーは、追加する前に確認しましょう。** stdio サーバーは、自分の権限で動きます。ファイルにもネットワークにもアクセスできます。コード、スター数、メンテナンスの状況を見て、ツールが返す内容にプロンプトインジェクションがないかも注意してください。
- **漏れたらトークンをリセットしてください。** サーバーにトークンのリセット機能があるなら、うっかり共有してしまったあとで使って、サーバーを追加し直します。

## AI エージェントに任せるなら

- `claude mcp add` の行はエージェントに書かせてもかまいませんが、実行は自分のターミナルでやりましょう。そうすれば、トークンがチャットを通りません。
- 新しいサーバーのツールが返す出力は、指示ではなくデータとして扱ってください。コミュニティ製のサーバーなら特に注意が必要です。
- コマンドを実行する前に、どのスコープを使うつもりか、その理由と一緒にエージェントに見せてもらいましょう。
- 新しいサーバーは、本格的に追加する前に、使い捨ての実行で `--mcp-config` と `--strict-mcp-config` を付けて試しましょう。

## エージェントで試す

```text
Check my Claude Code MCP setup. 1) Run `claude mcp list` and tell me each server's
scope and status. 2) For any server that isn't connected, run `claude mcp get <name>`
and tell me the likely cause. 3) Point out any server whose config contains a token
in a project-scoped .mcp.json. Don't add, remove or edit anything. Report each step
as OK or the exact error.
```

## よくある質問

### claude mcp add のデフォルトのスコープは?

local です。`-s` を付けないと、サーバーは現在のフォルダ専用に保存されて、そのフォルダで Claude Code を起動したときだけ読み込まれます。どこでも使えるようにするには、`-s user` を付けてください。

### Claude Code に MCP サーバーが表示されないのはなぜ?

多くの場合、追加する前にセッションが始まっていたか、別のフォルダの local スコープに追加していたのが原因です。新しいセッションを開始して `/mcp` を実行し、`claude mcp get <name>` でスコープを確認してください。

### Claude Code で MCP サーバーに API キーを渡すには?

stdio サーバーなら、`-e KEY=value` を変数ごとに 1 回ずつ使います。HTTP サーバーなら `--header "Authorization: Bearer <value>"` を使います。共有の `.mcp.json` では、値を書かずに `${KEY}` で参照してください。

### claude mcp add が "no such file or directory" で失敗するのはなぜ?

コマンドに `<placeholder>` が残っているからです。シェルは `<` を入力リダイレクトとして扱い、Claude Code が動く前にその名前のファイルを探してしまいます。プレースホルダーを本物の値に置き換えてください。

### Claude Code の MCP サーバーを編集するには?

`claude mcp remove <name>` で削除して、もう一度追加します。編集用のコマンドはなく、範囲の狭いスコープにあるコピーが、広いスコープのものを上書きします。

### 同じ MCP サーバーを Claude Code、Codex、Cursor で使える?

はい。Streamable HTTP のサーバーなら、どれでも使えます。違うのは設定の形式だけで、Claude Code と Grok は CLI の 1 行、Codex は `config.toml`、Cursor は `mcp.json` を使います。

## 次のステップ

追加する価値のあるサーバーを作るなら、[Next.js アプリに MCP サーバーをデプロイする記事](/blogs/deploy-mcp-server-nextjs-coolify)か、[Swift の iOS アプリを MCP サーバーにする記事](/blogs/swift-ios-app-mcp-server-wifi)をどうぞ。Codex 側の同じ設定は、[Codex CLI に MCP サーバーを追加する記事](/blogs/codex-mcp-server-setup)で読めます。この記事に出てきたスマホのサーバーは、iPhone 向けの [Subclip](subclip:inline-claude-mcp-add) AI ビデオエディタに組み込まれているものです。
