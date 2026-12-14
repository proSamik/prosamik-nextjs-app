---
title: macOS 用 MCP サーバーのセットアップ手順:AI のコンピュータ操作を Mac で動かす
seoTitle: macOS MCP サーバーの設定方法|AI に Mac を操作させる手順
description: macOS MCP サーバーを入れて、アクセシビリティと画面収録を許可し、Claude Code や Cursor につなぐ手順を解説します。Electron アプリに同梱できるかも確認しました。
category: MCP サーバー
publishedAt: 2026-11-18T01:33:39+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 6
readTime: 11 min
primaryKeyword: macos mcp
keywords: [mac mcp サーバー, macos コンピュータ操作 mcp, mcp サーバー mac, macos アクセシビリティ api mcp, peekaboo mcp, electron mcp サーバー]
related: [utm-mcp-server-macos-test-automation, virtual-machine-mcp-server-macos-test-automation, windows-mcp-server-for-mac-utm-vm, linux-mcp-server-ubuntu-desktop-control]
subclipBlurb: Subclip は MCP サーバーをつなげる AI 動画編集ツールで、macOS アプリもあります。エージェントの操作を録画して、短いデモ動画やバグ報告用のクリップに仕上げられます。
rankizzBlurb: Rankizz はキーワードの順位を追跡し、このようなガイドが検索で上位に出ているか、AI 検索に引用されているかを確認できます。Web アプリ、REST API、MCP で使えます。
---

このガイドを終えるころには、Mac 上で macOS MCP サーバーが動き、必要なプライバシー権限も設定済みで、Claude Code や Cursor とつながっているはずです。エージェントが画面を読み、クリックし、文字を入力し、アプリの UI を調べられるようになります。あわせて、こうしたサーバーが苦手な場面と、Electron アプリに同梱できるのかも説明します。

先にお断りしておくと、この構成をそのまま実行して確かめたわけではありません。以下のコマンドは各プロジェクトの README(2026-11-17 時点)に書かれていたものです。README に記載がなかった部分は、その旨を書いています。

![図:Claude Code または Cursor が、uvx macos-mcp serve で起動した macos-mcp サーバーと stdio で MCP 通信します。Terminal や Cursor など起動元のアプリに許可を与える TCC の枠の中で、サーバーは Accessibility でクリック、入力、UI ツリーの読み取りを行い、Screen Recording でスクリーンショットを撮って TextEdit や Finder などの Mac アプリを操作します。blocked の矢印は、操作できないパスワード欄と認証ダイアログを指しています。テストは使い捨てのユーザーか VM で行います。](https://cdn.prosamik.com/blogs/macos-mcp-server-computer-use/macos-mcp-server-tcc-permissions-diagram-20261214.webp)

## 先に結論

macOS MCP サーバーは、Model Context Protocol を通して、AI エージェントにデスクトップ操作のツール(スクリーンショット、クリック、入力、アクセシビリティツリーの読み取り)を渡すローカルプロセスです。最短の手順は次のとおりです。

1. `uv` と Python 3.11 以上をインストールします。
2. サーバーを登録します:`claude mcp add macos-mcp -- uvx macos-mcp serve`。
3. システム設定 > プライバシーとセキュリティで、サーバーを起動するアプリ(ターミナル、Cursor、VS Code)の **アクセシビリティ** と **画面収録** をオンにします。
4. そのアプリを再起動して、エージェントにスクリーンショットを撮らせ、開いているウィンドウを一覧させます。
5. 最初の動作確認より先に進むなら、使い捨ての macOS ユーザーか VM を使いましょう。

手順 2 は、README にある stdio 用のコマンド(`uvx macos-mcp serve`)から組み立てました。README に載っているのは Claude Desktop 用の JSON で、Claude Code 用のコマンドはありません。

## macOS MCP サーバーでできること

エージェントに、デスクトップ操作用の小さなツール群を公開します。役割はだいたい三つです。見る(スクリーンショットとアクセシビリティツリー)、動かす(マウス、キーボード、アプリとウィンドウの制御)、スクリプトを実行する(シェルや AppleScript)。

土台になる API は二つあります。**アクセシビリティ API** は、プロセスが UI 要素を読み取って入力を送るためのもので、macOS はアクセシビリティの権限で制限しています。**画面キャプチャ** は画面収録の権限で制限されています。どちらも Apple の TCC(Transparency, Consent and Control)が管理していて、ツールを初めて使うときに macOS が許可を求めてくるのはそのためです。

アクセシビリティベースのサーバーは、スクリーンショットだけのサーバーより安定します。エージェントは座標を当てずっぽうで指定せず、「Save」という名前のボタンをクリックできるからです。

## macOS MCP サーバーを選ぶ

決定版はありません。以下は、公式リポジトリで実在を確認できた選択肢で、それぞれ守備範囲が違います。

| サーバー | 方式 | インストール(公式の記載より) | メモ |
|---|---|---|---|
| Microsoft Hybrid Computer Use(`microsoft/Hybrid-Computer-Use`) | クロスプラットフォーム。macOS では AXUIElement と ScreenCaptureKit を使用 | サーバー名は `computer-use`、`computer-use mcp` で起動 | MIT ライセンス。ツールは `AX` と `GUI` の 2 つ。セットアップは `docs/MCP.md` にありますが、macOS の権限設定の手順はそこでは確認できませんでした |
| CursorTouch `MacOS-MCP` | アクセシビリティ API | `uvx macos-mcp serve` | Python 3.11 以上と uv が必要。ツールは Snapshot、Click、Type、Scroll、Shortcut、App、Shell など。stdio、SSE、streamable HTTP に対応 |
| `macos-computer-use-mcp`(PyPI) | スクリーンショット、入力、アクセシビリティツリー、OCR、アプリ別ツール | `pip install macos-computer-use-mcp` | Python 3.12 以上。v0.2.0 で 146 ツール。権限がなくても起動は止まらず、ツールがエラーを返します |
| Peekaboo(`steipete/Peekaboo`) | 画面キャプチャとアクセシビリティ。CLI と Mac アプリもあります | `brew install openclaw/tap/peekaboo` または npm パッケージ `@steipete/peekaboo`(Node 22 以上) | MIT ライセンス。MCP では CLI と同じツールが使えます。セットアップは `docs/MCP.md` |
| AppleScript / osascript 系サーバー | アプリの Automation 経由でスクリプトを実行 | サーバーによって異なります | メモや Finder のようにスクリプト対応のアプリには向いています。スクリプト辞書のないアプリは苦手です |

Apple が用意しているのはサーバーではなく土台です。アクセシビリティ API、ScreenCaptureKit、AppleScript、そして権限の仕組みです。おすすめできる Apple 公式の MCP サーバーは見つかりませんでした。

アプリのテストなら、まずアクセシビリティ重視のサーバー(`macos-mcp` か Hybrid Computer Use)から始めましょう。スクリーンショット中心のサーバーは、アプリのアクセシビリティ情報が乏しいときだけで十分です。

## サーバーをインストールする

uv が入っていなければ先にインストールして、サーバーを一度起動し、動くことを確認します。

```bash
brew install uv
uvx macos-mcp serve
```

プロセスが起動して、標準入力を待つ状態になれば OK です。README によると、v0.3.10 以降はサーバーを起動したときにアクセシビリティの許可を求めるダイアログが出ます。Ctrl+C で止めてください。

ログイン時にバックグラウンドサービスとして起動したい場合、公式にはこう書かれています。

```bash
macos-mcp install
macos-mcp uninstall
```

stdio ではなく localhost の HTTP で動かすなら、こうします。

```bash
uvx macos-mcp serve --transport streamable-http --host localhost --port 8000
```

`--host localhost` のままにしてください。LAN に公開してはいけません。

## アクセシビリティと画面収録を許可する

システム設定 > プライバシーとセキュリティを開き、サーバーを起動するアプリに対して次の二つをオンにします。

- **アクセシビリティ**:マウス、キーボード、UI の読み取り。
- **画面収録**:スクリーンショット。

macOS は、権限を Python のスクリプトではなく、プロセスを起動したアプリに紐づけます。Claude Code をターミナルの中で動かしているならターミナルに、Cursor の中で動かしているなら Cursor に許可を与えます。README では、アクセシビリティに Python と uv も挙げています。許可したあとはアプリを一度終了して開き直してください。新しい権限は、プロセスを再起動しないと反映されないことがよくあります。

状況がよくわからないときは、`tccutil reset ScreenCapture`(と `tccutil reset Accessibility`)でリセットできます。これは確認ダイアログをもう一度出させるだけで、権限を付与するコマンドではありません。

## Claude Code や Cursor につなぐ

Claude Code は 1 行のコマンドで登録できます。`--scope user` をつけると、すべてのプロジェクトで使えます。

```bash
claude mcp add --scope user macos-mcp -- uvx macos-mcp serve
claude mcp list
```

Cursor と Claude Desktop は JSON で設定します。README には Claude Desktop(`~/Library/Application Support/Claude/claude_desktop_config.json`)用の次のエントリが載っています。Cursor も MCP の設定ファイルで同じ `mcpServers` の形式を読みます。

```json
{
  "mcpServers": {
    "macos-mcp": {
      "command": "uvx",
      "args": ["macos-mcp", "serve"]
    }
  }
}
```

編集したらクライアントを再起動してください。`macos-mcp` が接続済みとして表示されるはずです。

Windows の VM も操作する場合は、`macos-local` と `windows-vm` のように接続先ごとに名前をつけておくと、エージェントが選び間違えません。Windows 側は [UTM の VM で Windows-MCP を動かす方法](/blogs/windows-mcp-server-for-mac-utm-vm)、Linux 側は [MCP で Linux デスクトップを操作する方法](/blogs/linux-mcp-server-ubuntu-desktop-control)で解説しています。

## エージェントで試す

まず読み取りだけのリクエストから始めて、そのあと害のない操作を一つだけ試します。次の文をそのまま貼ってください。

```text
Using the macos-mcp server:
1. Take a screenshot and describe what is on screen.
2. List the open apps and windows.
3. Open TextEdit, type "hello from the agent", and read the text back from the UI.
4. Do not save the file and do not touch any other app.
Report what you did and any tool that failed.
```

スクリーンショットの説明、ウィンドウの一覧、入力した文字が表示された TextEdit が返ってくるはずです。スクリーンショットが空だったり、ツールがエラーになったりしたら、「トラブルシューティング」へ進んでください。

実行の様子を見直したり共有したりしたいなら、[Subclip](subclip:inline-test-recording) が便利です。MCP サーバーをつなげる AI 動画編集ツールで、macOS アプリもあるので、画面録画を短いクリップに切り出すのに向いています。

## エージェントにできること、できないこと

メニュー、ボタン、テキスト欄、ウィンドウ管理、クリップボード、スクリプト対応アプリなど、普通のアプリ UI の大半はエージェントが操作できます。ただし、苦手な場面があります。

- **セキュア入力欄。** パスワード欄はセキュアイベント入力を有効にするため、macOS が合成キー入力をブロックします。`macos-mcp` の README にも「Some specialized input fields may not properly receive keystrokes.」(一部の特殊な入力欄はキー入力を受け付けないことがあります)とはっきり書かれています。
- **システムの認証ダイアログ。** 同じ README に「Cannot interact with system authentication dialogs.」(システムの認証ダイアログは操作できません)とあります。保護されたコンテキストで動くため、人が自分でクリックする必要があります。
- **アクセシビリティ対応が弱いアプリ。** 独自描画の UI は、アクセシビリティ API にほとんど情報を出しません。エージェントはスクリーンショットと座標に頼ることになります。
- **そのほかの権限。** `macos-computer-use-mcp` は、Automation(カレンダー、メモ、メールなどの AppleScript 操作)と、ファイル系ツール向けのフルディスクアクセスも挙げています。必要なものだけ許可しましょう。

## macOS MCP サーバーを Electron アプリに同梱する

はい、Electron アプリの中に MCP サーバーを入れて、ユーザーのデスクトップに配布できます。ただし、何でも操作できるサーバーを入れるのではなく、自分のアプリ専用の絞ったサーバーを作りましょう。仕組みは次のとおりです。

1. Electron のメインプロセスが、同梱した MCP サーバーを子プロセスとして起動します。サーバーは stdio か、`127.0.0.1` だけで待ち受ける HTTP で動きます。
2. ユーザーの MCP クライアント(Claude、Cursor、VS Code)がそれにつなぎます。stdio ならクライアントがバイナリを起動し、HTTP ならユーザーがローカルの URL を追加します。
3. 公開するツールはアプリ専用にします。たとえば `myapp.get_ui_tree`、`myapp.click_element`、`myapp.get_logs` のようなもので、「画面のどこでもクリックできる」ツールにはしません。

難しいのは権限です。TCC は許可を、アプリのコード署名、バンドル ID、パスに紐づけます。アプリが未署名だったり、アプリの ID が変わったりすると、macOS は別のアプリとみなして、また許可を求めます。調べた範囲では、子プロセスは通常、責任を持つ親プロセスの権限を引き継ぎますが、その連鎖が切れることもあり、Electron のヘルパーバンドルの ID は既定だと汎用的なものです。これらはフォーラムや Issue の報告なので、自分で必ず試してください。

実際に動かすためのポイントです。

- 固定した Developer ID で署名し、アプリを **公証(notarize)** します。バンドル ID はアップデートしても変えないでください。
- macOS の確認ダイアログが出る前に、なぜアクセシビリティと画面収録が必要なのかを説明する初回起動画面を用意します。
- ツールが自分のアプリの UI を調べるだけなら、どちらの権限も要らないかもしれません。OS レベルの操作より、アプリ内のフック(自前のレンダラー、DevTools プロトコル、IPC ブリッジ)を優先しましょう。
- 汎用のコンピュータ操作サーバーを、黙って同梱してはいけません。接続したすべてのエージェントに、ユーザーの Mac 全体を渡すことになります。

## トラブルシューティング

| エラー・症状 | 原因 | 対処 |
|---|---|---|
| スクリーンショットが真っ白、またはツールがエラーになる | 起動元のアプリに画面収録が許可されていない | プライバシーとセキュリティでオンにして、アプリを終了し、開き直す |
| クリックや入力が効かない | アクセシビリティが許可されていない | ターミナルかエディタ、README のとおり Python と uv にもアクセシビリティを許可し、再起動する |
| `permission_denied`(Hybrid Computer Use) | OS の権限が足りない | 公式には「Restore the operating-system permission and restart the provider.」とあります(OS の権限を戻してプロバイダを再起動) |
| すでに権限のある親プロセスの配下なのに、権限チェックが失敗する | `macos-mcp` の誤検知 | `MACOS_MCP_SKIP_PERMISSION_CHECK=1` を設定する(警告に格下げされます) |
| 入力はできているのに、欄に何も表示されない | セキュア入力欄、または特殊な入力欄 | 自分で入力するか、テストにはセキュアでない入力欄を使う |
| 認証プロンプトをクリックできない | 「Cannot interact with system authentication dialogs」 | 手動で承認する |
| サーバーが起動しない | Python か uv が古い | `macos-mcp` は Python 3.11 以上、`macos-computer-use-mcp` は 3.12 以上が必要 |
| アップデート後に許可ダイアログがまた出る | バイナリのパスか署名が変わって、許可が無効になった | 署名を固定したアプリを使うか、もう一度許可する |

## セキュリティ

macOS MCP サーバーは、デスクトップを丸ごと操作できる権限を持ちます。エージェントに見えるものは、そのままクリックされます。キーボードを他人に預けるのと同じだと考えてください。

- エージェントの実行には、別の macOS ユーザー、できれば VM を使いましょう。[macOS のテスト自動化に使う UTM](/blogs/utm-mcp-server-macos-test-automation)も参考にしてください。
- 始める前に、パスワードマネージャー、ネットバンキングのタブ、チャットアプリを閉じておきます。
- 権限は最小限にします。ツールが必要としない限り、フルディスクアクセスと Automation は許可しません。
- UI 操作だけで足りるなら、任意のシェルや AppleScript を実行するツールは無効にします。
- HTTP トランスポートは `localhost` にバインドして、ポートは絶対に公開しません。
- 使い終わったらサーバーを止めます。launchd サービスを入れた場合は、アンインストールもしてください。
- 破壊的な操作を承認する前に、エージェントが何をしようとしているか確認します。

## よくある質問

### macOS MCP サーバーとは何ですか?
Model Context Protocol を通して、Mac のデスクトップ操作(スクリーンショット、クリック、入力、アクセシビリティツリー、AppleScript)を AI エージェントに公開するローカルプログラムです。あなたの代わりに、エージェントがそれらのツールを呼び出します。

### macOS MCP サーバーにはどんな権限が必要ですか?
入力と UI の読み取りにはアクセシビリティ、スクリーンショットには画面収録が必要です。サーバーによっては、AppleScript 用の Automation や、ファイル系ツール用のフルディスクアクセスも使います。許可は、サーバーを起動するアプリに与えてください。

### エージェントはパスワード欄に入力できますか?
基本的にできません。セキュア入力欄は合成キー入力をブロックしますし、システムの認証ダイアログはこうしたサーバーでは操作できません。人が自分で完了する必要があります。

### macOS MCP サーバーを Electron アプリに同梱できますか?
できます。stdio か localhost の HTTP で子プロセスとして起動し、アプリに署名して公証し、自分のアプリ専用のツールだけを公開しましょう。許可ダイアログは署名済みのアプリの ID に紐づくので、その ID は変えないでください。

### メインの Mac で macOS MCP サーバーを動かしても安全ですか?
リスクがあります。エージェントは、開いているどのアプリでもあなたとして動けてしまいます。テストには使い捨てのユーザーか VM を使ってください。

## 次のステップ

同じエージェントを使い捨てのゲスト環境で動かすのが、より安全なやり方です。[macOS のテスト自動化に使う UTM](/blogs/utm-mcp-server-macos-test-automation)と、CI を意識した [macOS 向け仮想マシン MCP サーバー](/blogs/virtual-machine-mcp-server-macos-test-automation)の記事をどうぞ。

こうしたガイドを公開するなら、[Rankizz](rankizz:inline-guide-tracking) で「macos mcp」のようなキーワードでの順位や、AI 検索に引用されているかを追跡できます。
