---
title: Ubuntu デスクトップを操作する Linux MCP サーバーの立て方
seoTitle: Linux MCP サーバーの立て方|Ubuntu デスクトップ操作ガイド
description: Ubuntu にデスクトップ操作用の Linux MCP サーバーを入れ、実在する選択肢を比べ、Wayland ではなく X11 を選び、Mac のエージェントから SSH トンネルで接続する手順をまとめました。
category: MCP サーバー
publishedAt: 2026-11-18T01:34:40+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 5
readTime: 11 min
primaryKeyword: linux mcp サーバー
keywords: [linux mcp, ubuntu mcp サーバー, linux デスクトップ mcp サーバー, linux computer use, linux computer use mcp, xdotool mcp]
related: [utm-mcp-server-linux-test-automation, ssh-into-linux-vm-from-mac, windows-mcp-server-for-mac-utm-vm, macos-mcp-server-computer-use]
subclipBlurb: Subclip は MCP サーバーをつなげる AI 動画エディタです。エージェントが Linux デスクトップを操作する様子を短いクリップにして、バグ報告やデモに使えます。
rankizzBlurb: Rankizz は Web アプリ、REST API、MCP でキーワード順位と AI 検索での引用を追跡できます。こうしたガイドが見つけてもらえているかの確認に使えます。
---

このガイドを終えると、Ubuntu デスクトップ上で MCP サーバーが動き、AI エージェントがスクリーンショットの取得、アクセシビリティツリーの読み取り、クリック、入力、ウィンドウの切り替えをできるようになります。Mac から安全につなぐ方法も押さえます。Windows や macOS をすでにエージェントで操作していて、Linux でも同じことをしたい人向けです。

先に正直に書いておきます。これは調べて書いたセットアップガイドです。コマンドは上流の README とドキュメントから拾い、2026-11-17 に確認しました。この Linux 構成をそのまま実行したわけではありません。実際に動かしたのは Windows 版(UTM 上の Windows 11 ARM64 ゲストで、`windows-mcp` を HTTP のポート 8000 で公開)です。Linux も形は同じで、Mac 側にエージェント、操作したいマシンの中に MCP サーバーを置きます。上流で確認できなかった部分は、そのつど明記しています。

![図:Mac の Claude Code には、http://127.0.0.1:5200/mcp と bearer トークンを使う linux-vm エントリがあります。ssh -N -L 5200 のトンネルが、Ubuntu on Xorg のデスクトップセッションで起動した computer-use-linux mcp --listen 127.0.0.1:5200 につながります。サーバーは AT-SPI のアクセシビリティツリーを読み、入力とウィンドウ操作に xdotool、wmctrl、xprop を使って、デスクトップアプリのスクリーンショット、クリック、入力を行います。トークンなしのリクエストは 401 になり、トンネルが通っている証拠になります。Wayland は設定が増えるので、まず X11 で始めます。](https://cdn.prosamik.com/blogs/linux-mcp-server-ubuntu-desktop-control/linux-mcp-server-ssh-tunnel-x11-diagram-20261214.webp)

## 結論

いちばん短いドキュメント通りの手順は、Ubuntu の X11 セッションで `computer-use-linux` を localhost で待ち受けさせ、SSH トンネル経由でつなぐ方法です。

1. Ubuntu 24.04 に「Ubuntu on Xorg」でログインします(XFCE でも構いません)。
2. `sudo apt install -y xdotool wmctrl x11-utils nodejs npm`
3. `sudo npm install -g @agent-sh/computer-use-linux`
4. トークンファイルを作り、デスクトップセッション内で `computer-use-linux mcp --listen 127.0.0.1:5200` を実行します。
5. Mac から `ssh -N -L 5200:127.0.0.1:5200 user@UBUNTU_IP` を実行します。
6. MCP クライアントに `http://127.0.0.1:5200/mcp` を Bearer トークン付きで追加します。

## Linux デスクトップ操作の MCP サーバーとは

デスクトップ操作の MCP サーバーは、人間と同じ入力手段をエージェントに渡します。画面、マウス、キーボード、ウィンドウです。コマンドは実行できても GUI アプリを見たりクリックしたりできないシェル系や SSH 系の MCP サーバーとは別物です。Linux の GUI アプリをテストするなら前者が必要です。パッケージのインストールやログの確認だけなら後者で足りますし、両方を併用もできます。

Linux 向けのサーバーの多くは三つの層でできています。AT-SPI がボタンや入力欄の構造化ツリーを返し、`xdotool` や `wmctrl` といった X11 ツールが入力の注入とウィンドウ管理を担当し、スクリーンショット経路が画面のピクセルを取得します。

## 実在する選択肢

どれも上流のページで確認しました。エージェントは別のマシンにいるので、トランスポートの列が重要です。

| サーバー | Linux 対応 | トランスポート | メモ |
|---|---|---|---|
| [computer-use-linux](https://github.com/agent-sh/computer-use-linux) (agent-sh) | GNOME、KDE、Hyprland、niri、COSMIC、i3、Sway、汎用 X11 | 既定は stdio、`--listen` で HTTP | Rust 製、MIT、npm と crates.io で配布。X11 は動くが主対象ではない |
| [Hybrid Computer Use](https://github.com/microsoft/Hybrid-Computer-Use) (Microsoft) | AT-SPI2、X11、XTest 経由の Linux X11。macOS と Windows にも対応 | stdio のみ(ドキュメント上) | MIT。Linux 用バイナリは Go のソースからビルド。README は使い捨ての VM で使うよう警告している |
| gui-user (Yaskawa-Global) | AT-SPI2 と xdotool 経由の X11 | 未確認 | Glama に掲載。私は未検証 |
| desktop-mcp | 同名の PyPI パッケージは Windows 専用のようです | なし | Linux ビルドを確認できなかったので対象から外しました |

他のまとめ記事で `desktop-mcp` や `linux-computer-use` を見かけても、未検証のものとして扱ってください。Linux デスクトップ向けとして確認できる上流ページは見つかりませんでした。

## まず選ぶのは Wayland ではなく X11

X11 が最初の一歩として楽なのは、`xdotool`、`wmctrl`、XTest が許可を求めずにクリックや入力をできるからです。Wayland では、アプリが他のウィンドウへ入力を注入することが既定で禁止されています。`computer-use-linux` は `/dev/uinput`、RemoteDesktop ポータル、GNOME Shell 拡張のいずれかで対応しますが、設定が増え、ログアウトも必要です。

注意点があります。Ubuntu 25.10 以降は GNOME の Xorg セッションが削除され、ログイン画面に「Ubuntu on Xorg」が出ません。Ubuntu 22.04 と 24.04 は影響を受けません。新しいリリースなら Xubuntu を入れるか、XFCE を追加(`sudo apt install xfce4`)してそのセッションを選んでください。

## ステップ 1:X11 のデスクトップセッションを用意する

必要なのはシェルだけではなく、ログイン済みのグラフィカルセッションです。Ubuntu 24.04 ではログアウトし、ユーザー名をクリックして歯車アイコンから「Ubuntu on Xorg」を選びます。確認はこうします。

```bash
echo $XDG_SESSION_TYPE
echo $DISPLAY
```

`x11` と `:0` のような値が出れば OK です。`wayland` と出たらセッションが違います。

ヘッドレスのマシンにはまだセッションがありません。XFCE と xrdp、または仮想ディスプレイの作り方は [仮想マシン MCP サーバーのガイド](/blogs/virtual-machine-mcp-server-linux-test-automation) を見てください。

## ステップ 2:サーバーと X11 ヘルパーを入れる

上流の README が X11 用に挙げているヘルパーを入れます。入力に `xdotool`、ウィンドウに `wmctrl` と `xprop` です。`xprop` は `x11-utils` に入っています。

```bash
sudo apt update
sudo apt install -y xdotool wmctrl x11-utils nodejs npm
sudo npm install -g @agent-sh/computer-use-linux
computer-use-linux --help
```

`mcp`、`doctor`、`setup` を含むサブコマンド一覧が出るはずです。ビルド済みバイナリには glibc 2.28 以上が必要で、Ubuntu 22.04 と 24.04 は条件を満たしています。ARM64 のビルド済みバイナリが全リリースにあるかは未確認です。npm のインストールで見つからなければ、`cargo install computer-use-linux` でソースからビルドできます。

以前のチャットの回答では `scrot`、`imagemagick`、`zenity` も勧められました。私が読んだ README では必須と書かれていないので、基本のインストールからは外しました。

## ステップ 3:準備状況をチェックする

ログイン中のデスクトップセッション内で、同じユーザーとして実行します。

```bash
computer-use-linux setup
computer-use-linux doctor | jq .readiness
```

上流によると、`can_register_mcp_tools`、`can_build_accessibility_tree`、`can_send_development_input`、`can_query_windows` が `true` で、`blockers` が空になるのが正常です。`doctor` コマンドはスクリーンショットを撮らないので、エージェントが最初に撮るまではスクリーンショット経路が `unverified` と表示されることがあります。

## ステップ 4:Mac から届くようにサーバーを起動する

`computer-use-linux` は既定で stdio です。リモートのエージェント向けには、ループバックで HTTP モードを起動し、トークンを付けます。

```bash
openssl rand -hex 32 > ~/.cul-token && chmod 600 ~/.cul-token
COMPUTER_USE_LINUX_MCP_TOKEN_FILE=$HOME/.cul-token computer-use-linux mcp --listen 127.0.0.1:5200
```

README によると、エンドポイントは `/mcp` で、クライアントは `Authorization: Bearer <token>` を送ります。トークンがない、または違うと 401 が返ります。`0.0.0.0` のようにループバック以外へバインドする場合は、クライアントのホスト名ごとに `--allowed-host NAME` も必要です。`COMPUTER_USE_LINUX_ENABLE_SHELL=1` が設定されていると、HTTP モードは起動を拒否します。ポートは平文の HTTP なので、ループバックのままにしてトンネルで通してください。

起動はデスクトップセッション内のターミナルから行います。サーバーにはそのセッションの D-Bus と AT-SPI が必要で、素の SSH ログインにはそれがありません。

## ステップ 5:Mac から接続する

経路は三つあります。試す順に並べました。

1. **HTTP サーバーへの SSH トンネル(ドキュメント化されている範囲のみ)。** バインドは `127.0.0.1` のままにして、ポートを転送します。[Mac から Linux VM に SSH する方法](/blogs/ssh-into-linux-vm-from-mac) を参照してください。
2. **プライベートネットワーク内の直接 HTTP。** VM のアドレスにバインドし、`--allowed-host` とトークンを付けます。Mac が `http://<vm-ip>:8000/mcp` に接続していた私の Windows 構成と同じ形です。
3. **SSH 越しの stdio、またはブリッジ。** Hybrid Computer Use のような stdio 専用サーバーでは、`ssh user@host computer-use-linux mcp` のような起動や、`supergateway`、`mcp-proxy` といったブリッジが考えられます。`supergateway` の上流ドキュメントには `npx -y supergateway --stdio "<cmd>" --outputTransport streamableHttp --port 8000` があり、エンドポイントは `/mcp` です。`mcp-proxy` は `mcp-proxy --port=8080 -- <cmd>` で、既定では `127.0.0.1` にバインドします。どちらもデスクトップ操作サーバーで動くかは確認できていません。SSH 経由の stdio 起動も未確認で、`DISPLAY`、`DBUS_SESSION_BUS_ADDRESS`、`XDG_RUNTIME_DIR` も引き継ぐ必要があります。

経路 1 なら、Mac 側でトンネルを開きます。

```bash
ssh -N -L 5200:127.0.0.1:5200 user@UBUNTU_IP
```

続けて確認します。トークンなしの生リクエストは拒否されるはずです。

```bash
curl -i http://127.0.0.1:5200/mcp
```

README どおりなら `401` が返ります。Windows で同じ確認をしたときは `400 Bad Request: Missing session ID` でした。どちらにせよ、すぐ HTTP エラーが返れば Mac からサーバーに届いています。

## ステップ 6:Mac のエージェントをつなぐ

Claude Code では、トークンヘッダー付きで HTTP のサーバーとして追加します。

```bash
claude mcp add --transport http linux-vm http://127.0.0.1:5200/mcp --header "Authorization: Bearer $(ssh user@UBUNTU_IP cat .cul-token)"
```

ほかのクライアントでも必要なのは URL と Bearer ヘッダーの二つだけです。エントリ名は、`windows-vm` に合わせて `linux-vm` にしました。

## エージェントで試す

次のプロンプトをエージェントに貼ります。使い捨てマシンのスナップショット上でだけ実行してください。

```text
Using the linux-vm MCP server:
1. Call get_app_state and take a screenshot.
2. List open windows.
3. Open the text editor, type "Linux MCP test", and save it as mcp-test.txt on the Desktop.
4. Check the window title shows the file name.
5. Take a final screenshot and report pass or fail with the evidence.
```

サーバーには `list_windows`、`click`、`type_text`、`press_key`、`perform_action` もあります。サーバー自身の説明にあるとおり、毎ターンの最初に `get_app_state` を呼ぶのがポイントです。

## トラブルシューティング

| 症状 | 原因 | 対処 |
|---|---|---|
| curl で `401` | Bearer トークンがない | 想定どおりです。クライアントから `Authorization: Bearer <token>` を送ります |
| サーバーから `403` | ホストが許可されていない、または `Origin` ヘッダーがある | `--allowed-host NAME` を追加します。ブラウザのクライアントは非対応です |
| `404 Session not found` | アイドルのセッションが 1 時間で失効した | MCP セッションを初期化し直します |
| `doctor` に blockers が出る | AT-SPI や D-Bus がない、またはセッションが違う | `computer-use-linux setup` を実行し、デスクトップセッションから起動します |
| HTTP モードでサーバーが起動しない | `COMPUTER_USE_LINUX_ENABLE_SHELL=1` が設定されている | 設定を外すか、stdio を使います |
| GNOME Wayland で `can_query_windows` が false | Shell 拡張がない | `computer-use-linux setup-window-targeting` を実行してログアウト・ログインするか、Xorg に切り替えます |
| 要素のクリックが拒否される | `snapshot_id` が古い | `get_app_state` を呼び直して新しい ID を使います |

## セキュリティ

デスクトップ操作サーバーは、クリックと入力ができ、画面に映るファイルを読め、有効にすればシェルコマンドも実行できます。マシンは使い捨てのものとして扱ってください。

- 使い捨ての Ubuntu ユーザーと、巻き戻せるスナップショットかクローンを使います。
- SSH 鍵、ブラウザのセッション、API トークンは置きません。
- `run_shell` はオフのままにします。サーバーのユーザーの全権限で動きます。
- `127.0.0.1` にバインドし、Bearer トークンを付け、トンネルで入ります。ポートをインターネットやルーターに公開してはいけません。
- Microsoft の Hybrid Computer Use の README にも、信頼できないタスクは専用デスクトップか使い捨ての VM で実行するよう書かれています。

バグ報告用に実行の様子を録画するなら、[Subclip](subclip:inline-agent-run-clip) が使えます。MCP サーバーをつなげる AI 動画エディタで、エージェントの画面録画を短いクリップにするのに便利です。

## よくある質問

### Linux 用の MCP サーバーはありますか?
あります。`computer-use-linux` と Microsoft の Hybrid Computer Use はどちらも Linux デスクトップを操作できます。シェル系や SSH 系の MCP サーバーもありますが、GUI を見たりクリックしたりはできません。

### Linux の MCP サーバーは Wayland で動きますか?
`computer-use-linux` はいくつかの Wayland デスクトップに対応しますが、入力は `/dev/uinput`、ポータル、GNOME Shell 拡張のいずれかを通ります。X11 のほうが設定が少ないので、まずは X11 から始めてください。

### Mac のエージェントから stdio 専用の MCP サーバーを使えますか?
原理的には可能です。SSH 越しに起動するか、stdio から HTTP へのブリッジで包みます。デスクトップ操作サーバーでこの経路は検証していません。`computer-use-linux` は自前の `--listen` HTTP モードがあるので、この問題を避けられます。

### computer-use-linux と Hybrid Computer Use のどちらを選ぶべきですか?
パッケージで入れたいなら、リモート HTTP モードのある `computer-use-linux` です。Linux、macOS、Windows を一つの MCP サーバーでまかないたくて、ローカル stdio のためにソースからビルドしても構わないなら、Hybrid Computer Use を選びます。

### VM は必要ですか?
いいえ。グラフィカルセッションがあれば、専用の Ubuntu マシンでも動きます。VM ならスナップショットを取りやすいというだけです。

## 次のステップ

Linux マシンが UTM のゲストなら、[UTM のガイド](/blogs/utm-mcp-server-linux-test-automation) に進んでください。ハイパーバイザーを問わないテスト環境なら [仮想マシンのガイド](/blogs/virtual-machine-mcp-server-linux-test-automation) を読みましょう。Windows 版は [Mac 向け Windows MCP サーバー](/blogs/windows-mcp-server-for-mac-utm-vm)、macOS 版は [macOS MCP サーバーと Computer Use](/blogs/macos-mcp-server-computer-use) です。

こうしたガイドを公開するなら、[Rankizz](rankizz:inline-guide-tracking) で検索順位と AI 検索での引用を追跡できます。
