---
title: MacでWindows MCPサーバーを動かす方法(UTMのWindows 11 VM)
seoTitle: MacでWindows MCPサーバーを構築する方法(UTM VM)
description: UTMのWindows 11 ARM VMをWindows MCPサーバーにして、MacのエージェントからHTTP経由で操作します。実際のコマンドと、ハマったビルドエラーの直し方を紹介します。
category: MCPサーバー
publishedAt: 2026-11-18T01:30:06+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 4
readTime: 11 min
primaryKeyword: windows mcp
keywords: [windows mcp, windows mcp サーバー, windows 用 mcp サーバー, utm windows 仮想マシン, windows-mcp mac, uvx windows-mcp]
related: [utm-mcp-server-windows-test-automation, ssh-into-windows-vm-from-mac, macos-mcp-server-computer-use, linux-mcp-server-ubuntu-desktop-control]
subclipBlurb: Subclip は MCP サーバーを接続できる AI 動画エディターです。Windows VM で録画したエージェントのテスト実行から、失敗した場面だけを短いクリップにできます。
rankizzBlurb: Rankizz は、公開したガイドが検索で上位に出ているか、AI 検索に引用されているかを、Web アプリ・REST API・MCP サーバーで追跡します。
---

このガイドを終えると、Mac 上のエージェント(私は Claude Code を使っています)が、UTM で動く Windows 11 VM のスクリーンショットを撮り、クリックや入力、アプリの起動までできるようになります。サーバーも Windows にログインするたびに自動で立ち上がります。必要なのは、Mac、Windows 11 をインストール済みの UTM、そして 20 分ほどの時間です。以下は私が実際にたどった手順で、時間をいちばん食った 2 つのビルドエラーも含めています。

Windows MCP サーバーとは、Windows の中で動き、デスクトップ操作を MCP ツールとして公開するプログラムです。エージェントが Windows を直接触るわけではありません。`Screenshot`、`Click`、`Type` といったツールをネットワーク越しに呼ぶと、サーバーが代わりに実行します。私が使ったのは、オープンソースの [Windows-MCP](https://github.com/CursorTouch/Windows-MCP) です。

![図:Mac 上の Claude Code にある windows-vm エントリが、ポート 8000 の /mcp に HTTP で接続します。UTM 上の Windows 11 ARM VM では、リクエストが TCP 8000 を許可した Windows Firewall のルールを通って windows-mcp serve に届き、サーバーが Windows のデスクトップを操作します。スケジュールタスク windows-mcp-server がログイン時にサーバーを起動し、curl で 400 Missing session ID が返れば Mac から届いている証拠です。](https://cdn.prosamik.com/blogs/windows-mcp-server-for-mac-utm-vm/windows-mcp-server-utm-vm-diagram-20261214.webp)

## 先に結論

Windows VM 側で、次の順に進めます。

1. UTM のネットワークモードを共有ネットワークにして、Windows を起動する。
2. uv をインストールする。`powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"` を実行し、そのあと PowerShell を開き直す。
3. サーバーを起動する。`uvx --python 3.12 --no-build-package cryptography windows-mcp serve --transport streamable-http --host 0.0.0.0 --port 8000 --allow-insecure-remote`
4. ファイアウォールでポート 8000 を許可する(管理者権限の PowerShell)。
5. `ipconfig` で VM の IP を調べ、Mac で `curl -v http://<ip>:8000/mcp` を実行する。`400 Bad Request: Missing session ID` が返れば成功。
6. `http://<ip>:8000/mcp` を、HTTP の MCP サーバーとして Mac のエージェントに追加する。
7. `windows-mcp install` を実行して、ログイン時に自動起動させる。

手順 3 の前に「セキュリティ」の節を読んでください。このサーバーには認証がありません。

## 動作確認した環境

| 項目 | 内容 |
|---|---|
| ホスト | MacBook、macOS |
| ハイパーバイザー | UTM、ネットワークモードは共有ネットワーク |
| ゲスト | Windows 11 ARM64 |
| ゲストの IP | `192.168.x.x` の範囲のアドレス(自分の値は `ipconfig` で確認) |
| uv | 0.13.9、公式の PowerShell インストーラーで導入 |
| windows-mcp | 0.8.9(fastmcp に依存) |
| Mac 側のエージェント | Claude Code、サーバー名は `windows-vm` |

公式には Windows-MCP は Python 3.14 以上が必要とされています。私は uv 経由の Python 3.12 で動かせたので、ARM64 では絶対条件というより推奨のデフォルトだと考えてよさそうです。x86 の Windows では結果が違うかもしれません。

## ステップ 1:UTM を共有ネットワークにする

使うのは共有ネットワークです。UTM のドキュメントによると、ホストが通信を中継し、ゲストは Mac と同じネットワークを共有するので、追加設定なしで互いに通信できます。UTM で VM の設定を開き、「ネットワーク」で共有ネットワークを選んでから Windows を起動します。私の VM は最初からこの設定だったので、何も変えていません。ほかのモードと使い分けは、[UTM テスト自動化の記事](/blogs/utm-mcp-server-windows-test-automation)にまとめています。

## ステップ 2:Windows に uv をインストールする

私の VM には `pip` が入っておらず、`pip install uv` は `The term 'pip' is not recognized` で失敗しました。pip は要りません。PowerShell で公式インストーラーを実行します。

```powershell
powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"
```

出力はこうなりました。

```text
downloading uv 0.13.9 (aarch64-pc-windows-msvc)
installing to C:\Users\<user>\.local\bin
  uv.exe
  uvx.exe
  uvw.exe
everything's installed!
```

インストール後は PowerShell を新しく開いてください。開き直せない場合は、今のウィンドウだけ PATH に uv を追加します。

```powershell
$env:Path = "C:\Users\<user>\.local\bin;$env:Path"
uv --version
```

## ステップ 3:サーバーを起動する(ARM64 のビルドエラーを回避)

README にある素直なコマンド `uvx windows-mcp serve` は、私の VM では動きませんでした。uv が Python 3.15 を選び、`pyyaml` の Windows ARM64 向けビルド済みパッケージが見つからず、ソースからのコンパイルを始めたためです。

```text
Microsoft Visual C++ 14.0 or greater is required
```

Python を 3.12 に固定すると `pyyaml` は通りましたが、今度は `cryptography` 50.0.2 で失敗しました。Rust と MSVC のリンカーが必要で、まっさらな Windows にはどちらもありません(`link.exe` が見つからない)。winget で Visual Studio Build Tools を入れてみましたが、入ったのはランチャーだけで C++ のワークロードは入らず、リンカーは見つからないままでした。そこで諦めました。最終的にうまくいったのは、`cryptography` をビルドせず、ビルド済みパッケージを使うよう uv に伝える方法です。

```powershell
uvx --python 3.12 --no-build-package cryptography windows-mcp serve --transport streamable-http --host 0.0.0.0 --port 8000 --allow-insecure-remote
```

このウィンドウは開いたままにしてください。`--host 0.0.0.0` はすべてのインターフェースで待ち受ける指定で、Mac から届かせるのに必要です。`--allow-insecure-remote` は、私のバージョンで認証なしのままローカル以外のアドレスにバインドするために必要だったフラグです。公式 README には載っておらず、README にあるのは `--auth-key` のほうです。詳しくは「セキュリティ」を見てください。

## ステップ 4:Windows ファイアウォールでポート 8000 を開く

Mac から接続できないときは、ポートを許可します。管理者権限の PowerShell で実行します。

```powershell
New-NetFirewallRule -DisplayName "Windows MCP 8000" -Direction Inbound -Protocol TCP -LocalPort 8000 -Action Allow
```

## ステップ 5:Mac から確認する

Windows の `ipconfig` でゲストの IP(IPv4 の行)を調べます。UTM の共有ネットワークでは、私の VM は `192.168.x.x` の範囲でした。そのうえで Mac から次を実行します。

```bash
curl -v http://<vm-ip>:8000/mcp
```

期待される出力(抜粋)です。

```text
* Connected to <vm-ip> (<vm-ip>) port 8000
> GET /mcp HTTP/1.1
< HTTP/1.1 400 Bad Request
{"jsonrpc":"2.0","id":null,"error":{"code":-32600,"message":"Bad Request: Missing session ID"}}
```

このエラーは成功のしるしです。素の GET は正しい MCP リクエストではないのでサーバーが拒否しますが、それは Mac からサーバーに届いたという証拠でもあります。逆に `curl` が固まるなら、サーバーが動いていないか、ファイアウォールに止められています。「トラブルシューティング」を見てください。

## ステップ 6:Mac のエージェントをつなぐ

VM を HTTP の MCP サーバーとして追加します。Claude Code の公式ドキュメントに沿うと、こうです。

```bash
claude mcp add --transport http windows-vm http://<vm-ip>:8000/mcp
```

`.mcp.json` に書く場合は次のとおりです。

```json
{
  "mcpServers": {
    "windows-vm": {
      "type": "http",
      "url": "http://<vm-ip>:8000/mcp"
    }
  }
}
```

ほかのクライアントではトランスポートを指定するキーが違いますが、大事なのは URL です。Claude Code で `/mcp` を実行すると、サーバーがつながっているか確認できます。

### エージェントが使えるツール

公式 README には 21 個のツールが載っています。`Click`、`Type`、`Scroll`、`Shortcut`、`Screenshot`、`Snapshot`、`App`、`PowerShell`、`FileSystem`、`Clipboard`、`Process`、`Registry` などです。`Snapshot` は、エージェントが操作できる UI の内容を返します。危ないのは `PowerShell` と `Registry` です。README によると `--exclude-tools` でツールを絞れますが、このフラグは私自身はまだ試していません。

## ステップ 7:ログイン時に自動起動する

PowerShell のウィンドウを開きっぱなしにはしたくありませんでした。Windows-MCP には `install` コマンドがあり、ユーザー単位のタスクスケジューラのタスク `windows-mcp-server` を作ってくれます。私はこう実行しました。

```powershell
uvx --python 3.12 --no-build-package cryptography windows-mcp install --transport streamable-http --host 0.0.0.0 --port 8000
```

最初は `--allow-insecure-remote` も付けたところ、`install` に拒否されたので、付けないでください。付けなくても動き、curl の確認でも同じ 400 が返りました。作られたのは次のものです。

- タスク `windows-mcp-server`
- `C:\Users\<user>\.windows-mcp\start-server.cmd` のラッパー
- 同じフォルダーの `server.log` と `server.error.log` のログ

状態の確認と管理は次のコマンドです。

```powershell
Get-ScheduledTask -TaskName "windows-mcp-server"
Get-NetTCPConnection -LocalPort 8000 -State Listen
Get-Content "$env:USERPROFILE\.windows-mcp\server.log" -Tail 50
Stop-ScheduledTask -TaskName "windows-mcp-server"
Start-ScheduledTask -TaskName "windows-mcp-server"
```

削除するには、同じ `uvx ... windows-mcp uninstall` を実行します。ログイン時に始まるタスクは、誰かがログインして初めて動きます。無人のテスト用 VM にするなら、Windows の自動サインインも必要です。私はそこまで設定していません。

## トラブルシューティング

| 症状 | 原因 | 対処 |
|---|---|---|
| `pip : The term 'pip' is not recognized` | Python と pip が入っていない | pip は使わず、uv の PowerShell インストーラーを使う。 |
| インストール直後に `uv` が見つからない | インストーラーが PATH を変えたが、開いているシェルには反映されていない | PowerShell を開き直すか、上記のとおり `$env:Path` を設定する。 |
| `pyyaml` のビルド中に `Microsoft Visual C++ 14.0 or greater is required` | uv が Python 3.15 を選び、ARM64 のビルド済みパッケージがない | `--python 3.12` を付ける。 |
| `cryptography` 50.0.2 のビルドが失敗、maturin、`link.exe` がない | Windows に Rust と MSVC のツールチェーンがない | `--no-build-package cryptography` を付ける。 |
| Mac からの `curl` が固まる | サーバーが動いていないか、ポート 8000 が塞がれている | サーバーのウィンドウを確認し、ファイアウォールのルールを追加する。 |
| `400 Bad Request: Missing session ID` | エラーではない。素の GET は正しい MCP 呼び出しではない | MCP クライアントで接続する。 |
| `install` が `--allow-insecure-remote` を拒否する | 私のバージョンでは `serve` にしか使えないフラグ | `install` のコマンドから外す。 |

## セキュリティ

`--allow-insecure-remote` を付けると、ポート 8000 に届く人なら誰でも、パスワードなしで VM を操作できます。クリックや入力、画面の閲覧、そしてツールが有効なら PowerShell の実行までです。リモートデスクトップを開けっぱなしにするのと同じだと考えてください。

私がやっていることと、おすすめの対策です。

- VM は UTM の共有ネットワークに置く。ルーターやトンネルでポート 8000 を外に出さない。
- 個人のアカウントやブラウザーのセッション、秘密情報がない、使い捨ての Windows ユーザーを使う。
- エージェントを動かす前に UTM のスナップショットを取り、いつでも戻せるようにする。
- 公式には `--auth-key`(ベアラートークン)、`--ip-allowlist`、`--tools`、`--exclude-tools` があります。これらは README の記載で、私は試していません。頼る前に自分で検証してください。なお README には `install` 向けの認証フラグは載っていません。
- 止めるには `Stop-ScheduledTask -TaskName "windows-mcp-server"` か `windows-mcp uninstall` を実行し、ファイアウォールのルールは `Remove-NetFirewallRule -DisplayName "Windows MCP 8000"` で閉じます。

## エージェントでテストする

サーバーがつながったら、これを Mac のエージェントに貼ってください。アプリ名は実際のものにして、戻せるスナップショットを用意しておきます。

```text
Using the windows-vm MCP server:
1. Take a screenshot of the desktop and list the apps you can see.
2. Open Notepad, type "mcp test 1", and take a screenshot.
3. Close Notepad without saving.
4. Report PASS if the screenshot in step 2 showed the text, otherwise FAIL
   with the exact error. Do not run PowerShell or touch the registry.
```

実行が失敗したときは、失敗した場面の画面録画があると説明の手間が大きく減ります。[Subclip](subclip:inline-test-recording) は MCP サーバーを接続できる AI 動画エディターなので、エージェントのワークフローから離れずに、そのクリップを切り出せます。

## よくある質問

### Windows MCP サーバーとは何ですか?

Windows の中で動くプログラムで、スクリーンショット、クリック、入力、アプリの起動といったデスクトップ操作を MCP ツールとして公開します。別のマシンにいるエージェントが、stdio か HTTP でそれを呼び出します。

### VM なしで Mac 上で動かせますか?

動かせません。サーバーは自分が動いている Windows のデスクトップを操作するので、Windows が必要です。Apple Silicon の Mac なら、UTM のような VM か、別の Windows マシンを使うことになります。

### Python のインストールは必要ですか?

私は不要でした。`--python 3.12` を指定すると、uv が必要に応じて Python 3.12 をダウンロードしてくれます。Python も pip も自分ではインストールしていません。

### ARM64 の VM でサーバーのビルドに失敗したのはなぜですか?

私の場合は `pyyaml` と `cryptography` が、uv の選んだ Python バージョンに対応する Windows ARM64 のビルド済みパッケージを持っておらず、C++ のツールチェーンもないまま uv がコンパイルしようとしたためです。Python を 3.12 に固定し、`--no-build-package cryptography` を付けてください。

### `--allow-insecure-remote` は安全ですか?

隔離したネットワーク上の使い捨て VM でだけです。認証がなくなります。それ以上の対策が必要なら `--auth-key` を使い、先に動作を確認してください。

## 次のステップ

UTM には、テストを定期的に回すようになると効いてくるネットワークモード、スナップショット、コマンドライン操作があります。詳しくは [UTM MCP サーバーで Windows のテストを自動化する方法](/blogs/utm-mcp-server-windows-test-automation)にあります。VM のウィンドウを開かずにサーバーを再起動したりログを読んだりしたいなら、[Mac から Windows VM に SSH でつなぐ](/blogs/ssh-into-windows-vm-from-mac)設定が便利です。ほかのゲスト OS で同じことをするなら、[macOS](/blogs/macos-mcp-server-computer-use) と [Linux](/blogs/linux-mcp-server-ubuntu-desktop-control) をどうぞ。
