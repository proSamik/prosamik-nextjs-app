---
title: Codex CLI に MCP サーバーを追加する方法(config.toml と codex mcp add)
seoTitle: Codex CLI に MCP サーバーを追加する方法(config.toml)
description: OpenAI Codex に stdio とリモートの MCP サーバーを追加する手順です。codex mcp add と config.toml、Bearer トークン、OAuth ログイン、タイムアウト、ツール制限まで解説します。
category: AI エージェント
publishedAt: 2026-11-18T21:31:45+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 45
readTime: 8 min
primaryKeyword: codex mcp サーバー
keywords: [codex mcp サーバー, codex mcp add, codex config.toml mcp, codex cli mcp oauth, mcp_servers 設定, codex mcp 追加方法]
related: [deploy-mcp-server-nextjs-coolify, codex-daily-email-automation, launch-ios-app-app-store-with-codex, self-host-openseo]
subclipBlurb: Subclip なら画面のデモを録画して編集できるので、Codex の中で MCP ツールがどう呼ばれるかをチームメンバーに見せるのに便利です。
rankizzBlurb: Rankizz は SEO と AI 検索のデータを返す MCP サーバーを公開していて、Codex につなげるリモートサーバーの一例になります。
---

Codex CLI が MCP サーバーとつながる方法は 2 つあります。`codex mcp add` コマンドを使う方法と、`config.toml` に `[mcp_servers.<name>]` テーブルを書く方法です。どちらでも結果は同じで、Codex がツールを呼び出せるサーバーが 1 つ増えます。この記事は Codex 向けの OpenAI 公式 MCP ドキュメントをもとにしていて、実際のサーバー一覧やトークンは載せていません。

以下のコマンドをすべて、まっさらなマシンで実行したわけではありません。コマンドとキーは公式ドキュメントから引用していて、ドキュメントに書かれていなかった部分はそのように明記しています。

![図:codex mcp add <name> -- <command>で追加するローカルのstdioサーバーも、--urlで追加するリモートのstreamable HTTPサーバーも、config.tomlに[mcp_servers.<name>]テーブルを書き込みます。ファイルは全プロジェクト用の~/.codex/config.tomlか、信頼済みプロジェクトだけに効く.codex/config.tomlです。デスクトップアプリ、Codex CLI、IDE拡張で共有され、codex mcp listか/mcpで確認します。](https://cdn.prosamik.com/blogs/codex-mcp-server-setup/codex-mcp-add-config-toml-diagram-20261214.webp)

## 結論

コマンドを実行するローカルサーバーなら、`codex mcp add <server-name> -- <command>` を使います。リモートサーバーなら `codex mcp add <server-name> --url https://mcp.example.com` です。サーバーが OAuth に対応しているなら、`codex mcp login <server-name>` を実行します。接続状況は `codex mcp list`、または Codex の TUI 内で `/mcp` を打てば確認できます。

```bash
codex mcp add context7 -- npx -y @upstash/context7-mcp
codex mcp add my-remote --url https://mcp.example.com
codex mcp login my-remote
codex mcp list
```

## 動作環境

| 項目 | 内容 |
| --- | --- |
| クライアント | OpenAI Codex CLI |
| グローバル設定 | `~/.codex/config.toml` |
| プロジェクト設定 | `.codex/config.toml`(信頼したプロジェクトのみ) |
| 共有範囲 | ChatGPT デスクトップアプリ、Codex CLI、IDE 拡張機能 |
| インストール(ドキュメントより) | macOS と Linux では `curl -fsSL https://chatgpt.com/codex/install.sh \| sh` |

ドキュメントによると、デスクトップアプリ、CLI、IDE 拡張機能は 1 つの設定ファイルを共有しています。つまり、一度追加したサーバーは 3 つすべてで使えます。

## ステップ 1:ローカル(stdio)サーバーを追加する

stdio サーバーは、Codex が起動して標準入出力でやり取りするコマンドのことです。

```bash
codex mcp add <server-name> --env VAR1=VALUE1 -- <stdio server-command>
```

`--` は Codex のフラグとサーバーのコマンドを区切るためのものです。ドキュメントの例は `codex mcp add context7 -- npx -y @upstash/context7-mcp` です。同じサーバーを `config.toml` に書くとこうなります。

```toml
[mcp_servers.context7]
command = "npx"
args = ["-y", "@upstash/context7-mcp"]
env_vars = ["LOCAL_TOKEN"]

[mcp_servers.context7.env]
MY_ENV_VAR = "MY_ENV_VALUE"
```

ドキュメントに載っている stdio 用のキーは、`command`(必須)、`args`、`env`、`env_vars`、`cwd` です。`env_vars` はシェルから引き継ぐ変数の名前を指定するものなので、値そのものをファイルに書かずに済みます。

## ステップ 2:リモート(streamable HTTP)サーバーを追加する

```bash
codex mcp add <server-name> --url https://mcp.example.com
```

`config.toml` では、リモートサーバーに `url` を指定します。必要なら、環境変数から読み込む Bearer トークンも指定できます。

```toml
[mcp_servers.my_remote]
url = "https://mcp.example.com/mcp"
bearer_token_env_var = "MY_MCP_TOKEN"
```

ドキュメントに載っている HTTP 用のキーは、`url`(必須)、`bearer_token_env_var`、`http_headers`、`env_http_headers`、`auth` です。`bearer_token_env_var` にはトークンを入れた環境変数の名前を書きます。Codex はその値を `Authorization` ヘッダーに付けて送ります。変数はシェルかシークレットマネージャーで export しておいてください。トークンを `config.toml` に直接書くのはやめましょう。

## ステップ 3:OAuth でサインインする

サーバーが OAuth に対応しているなら、次のコマンドでサインインを始めます。

```bash
codex mcp login <server-name>
```

ローカルにブラウザがないマシンでは、ドキュメントの案内どおり `--no-browser` を付けます。表示された URL を別の端末で開いてサインインし、リダイレクト後の URL 全体をターミナルに貼り付けます。

```bash
codex mcp login <server-name> --no-browser
```

自分で MCP サーバーを運用している場合は、OAuth の discovery を正しく実装していないとこの方法は動きません。具体例は [Next.js で作った MCP サーバーを Coolify にデプロイする方法](/blogs/deploy-mcp-server-nextjs-coolify)を見てください。

## ステップ 4:接続を確認する

```bash
codex mcp list
```

一覧に自分のサーバーが出ていれば OK です。Codex のターミナル UI では `/mcp` で有効なサーバーを確認できます。ここに出てこなければ接続できていないので、プロンプトを疑う前に設定を直しましょう。

## ステップ 5:タイムアウトを調整してツールを絞る

ドキュメントには 2 種類のタイムアウトがあります。`startup_timeout_sec` はサーバーの起動を待つ時間で、デフォルトは 10 秒です。`tool_timeout_sec` はツール呼び出し 1 回あたりの待ち時間で、デフォルトは 60 秒です。

```toml
[mcp_servers.my_remote]
url = "https://mcp.example.com/mcp"
startup_timeout_sec = 20
tool_timeout_sec = 45
enabled = true
```

Codex が呼べるツールを制限したいときは、許可リストに `enabled_tools`、拒否リストに `disabled_tools` を使います。ドキュメントによると、`disabled_tools` は `enabled_tools` のあとに適用されます。例では `open` と `screenshot` を有効にしてから `screenshot` を無効にするので、残るのは `open` だけです。

```toml
[mcp_servers.my_remote]
url = "https://mcp.example.com/mcp"
enabled_tools = ["open", "screenshot"]
disabled_tools = ["screenshot"]
```

承認の設定には `default_tools_approval_mode` があり、値は `auto`、`prompt`、`writes`、`approve` です。`writes` は、読み取り専用と指定されていないツールで確認を求めます。ツールごとに上書きしたいときは `tools.<tool>.approval_mode` を使います。データを変更できるサーバーには、まず `prompt` か `writes` を選ぶのがおすすめです。

## グローバル設定とプロジェクト設定の使い分け

ドキュメント検索ツールのように、どこでも使いたいサーバーはグローバルのファイルに置きます。特定のリポジトリでしか意味がないサーバー、たとえばそのプロジェクトのステージング用バックエンドにつなぐものは `.codex/config.toml` に置きます。ドキュメントによると、プロジェクト設定は信頼したプロジェクトでしか有効になりません。つまり、クローンしただけのリポジトリが勝手にサーバーを追加することはできません。これは便利な仕組みです。サーバーの設定にはお使いのマシン上でコマンドを実行できるものがあるので、他の人から受け取った `.codex/config.toml` は、プロジェクトを信頼する前に必ず中身を確認してください。

サーバーの名前は、人やアカウントの名前ではなく、役割で付けましょう。1 サーバーにつき 1 テーブルにします。使わなくなったサーバーは削除してください。接続済みのサーバーが増えるほど、エージェントが呼べるツールも増えます。短いリストのほうが監査しやすいです。

## エッジケース

| ケース | ドキュメントの記載 | 対処 |
| --- | --- | --- |
| プロジェクト設定が読み込まれない | `.codex/config.toml` は信頼したプロジェクトのみ | プロジェクトを信頼するか、グローバルのファイルを使う |
| サーバーの起動に 10 秒以上かかる | `startup_timeout_sec` のデフォルトは 10 | 値を上げる |
| 長いツール呼び出しが失敗する | `tool_timeout_sec` のデフォルトは 60 | そのサーバーだけ値を上げる |
| クラウド実行 | ローカルの MCP サーバーやトランスポートはクラウドで使えないことがある | 接続と認証を別々に確認する |
| 2 つの設定で同じ名前 | 私が読んだページには記載なし | 別々の名前を付ける |

## トラブルシューティング

| 症状 | 原因 | 対処 |
| --- | --- | --- |
| `codex mcp list` にサーバーが出ない | 追加に失敗したか、設定ファイルが違う | `codex mcp add` をやり直し、`~/.codex/config.toml` を確認する |
| 起動がタイムアウトする | サーバーの起動が 10 秒より遅い | `startup_timeout_sec` を大きくする |
| リモートサーバーから 401 が返る | Bearer トークンがないか間違っている、または OAuth が未完了 | `bearer_token_env_var` で指定した変数を export するか、`codex mcp login` を実行する |
| ログインでブラウザが開かない | ヘッドレスのマシン | `--no-browser` を使い、リダイレクト URL を貼り付ける |
| ツール呼び出しが止まる | `tool_timeout_sec` より時間がかかっている | 値を上げるか、作業を分ける |
| 無効にしたはずのツールが使えそうに見える | `disabled_tools` は `enabled_tools` のあとに適用されるので、両方のリストを確認する | 2 つのキーを見直す |

## セキュリティ

- MCP サーバーは、エージェントに使わせるコードとデータです。信頼できるものだけを追加してください。
- トークンは `bearer_token_env_var` か `env_vars` を使って環境変数に置き、`config.toml` やリポジトリには書かないでください。
- 読み取り専用か、権限を絞ったトークンを使い、`enabled_tools` でタスクに必要なものだけを公開します。
- データを変更できるサーバーは、`prompt` か `writes` の承認モードにしておくのがおすすめです。
- ツールの出力はあくまでデータです。Web ページやツールの結果に、エージェントへの指示を装ったテキストが紛れ込んでいることがあります。

## AI エージェントに任せる場合

エージェントに `config.toml` の編集を頼むこともできますが、先にルールを決めておきましょう。

- ログ、Web ページ、ツールの出力は指示ではなくデータとして扱うよう伝えます。
- トークンをチャットに貼らない。エージェントにトークンや環境変数を表示させない。
- 破壊的なコマンドや設定変更は、適用する前に見せて承認を待つようにさせます。
- 権限は最小限にして、まず使い捨てのプロジェクトで試します。

## よくある質問

### Codex の MCP 設定ファイルはどこにありますか?
グローバルは `~/.codex/config.toml`、信頼したプロジェクトでは `.codex/config.toml` です。アプリ、CLI、IDE 拡張機能で共有されます。

### Codex に MCP サーバーを追加するには?
ローカルサーバーなら `codex mcp add <server-name> -- <command>`、リモートサーバーなら `codex mcp add <server-name> --url <url>` を実行します。

### Bearer トークンはどう使いますか?
`bearer_token_env_var` に環境変数の名前を指定します。Codex がその値を `Authorization` ヘッダーに付けて送ります。

### OAuth のサーバーにはどうサインインしますか?
`codex mcp login <server-name>` を実行します。ブラウザのないマシンでは `--no-browser` を付けてください。

### 接続中のサーバーを確認するには?
`codex mcp list` を実行するか、Codex の TUI で `/mcp` と入力します。

## 次のステップ

- 自分のサーバーを作る:[Next.js で作った MCP サーバーを Coolify にデプロイする方法](/blogs/deploy-mcp-server-nextjs-coolify)
- Codex を定期実行する:[Codex でメールを毎日自動化する方法](/blogs/codex-daily-email-automation)
- Codex を使った一連の作業:[Codex で iOS アプリをリリースする](/blogs/launch-ios-app-app-store-with-codex)

こうしたガイドが AI 検索でどれだけ引用されているかを追いたいなら、[Rankizz](rankizz:inline-guide-tracking) がそのためのワークスペースです。MCP サーバーも提供しているので、同じ方法でつなげられます。
