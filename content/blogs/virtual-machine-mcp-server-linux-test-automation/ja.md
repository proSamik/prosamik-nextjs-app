---
title: 仮想マシン MCP サーバーで Linux のテストを自動化する方法
seoTitle: 仮想マシン MCP サーバーで Linux の GUI テストを自動化する
description: ハイパーバイザーか専用 Ubuntu マシンを選び、デスクトップを用意して、エージェントによる Linux GUI テストを設計します。証拠の残し方、ゴールデンイメージ、不安定さへの対処も解説します。
category: VM テスト自動化
publishedAt: 2026-11-18T01:32:22+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 9
readTime: 12 min
primaryKeyword: 仮想マシン MCP サーバー
keywords: [VM MCP サーバー, Linux テスト自動化 エージェント, xvfb mcp, ヘッドレス Ubuntu デスクトップ, ゴールデンイメージ VM テスト, 専用 Ubuntu マシン MCP]
related: [utm-mcp-server-linux-test-automation, linux-mcp-server-ubuntu-desktop-control, virtual-machine-mcp-server-windows-test-automation, virtual-machine-mcp-server-macos-test-automation]
subclipBlurb: Subclip は MCP サーバーをつなげる AI 動画エディターです。テスト実行の録画を短いクリップにして、失敗した CI の報告に添付できます。
rankizzBlurb: Rankizz は Web アプリ、REST API、MCP からキーワード調査と順位、AI 検索での引用を追跡できるので、テスト自動化の記事が見つけてもらえているか確認できます。
---

この記事では、デスクトップ操作用の MCP サーバーを通じて AI エージェントがテストできる Linux マシン(仮想でも物理でも OK)の作り方と、何度やっても同じ結果になるテストの設計方法を紹介します。ハイパーバイザーには依存しない内容です。UTM での手順は [UTM ガイド](/blogs/utm-mcp-server-linux-test-automation)、サーバー自体のインストールは [Linux MCP サーバーのガイド](/blogs/linux-mcp-server-ubuntu-desktop-control)を読んでください。

この記事は調べた内容をまとめたもので、2026-11-17 時点の公式ドキュメントと照らし合わせています。Linux の構成はまだ実際には動かしていません。動かしたのは Windows 版です(UTM の Windows 11 ARM64 ゲストを Shared Network(`192.168.x.x` のアドレス)につなぎ、`windows-mcp` をポート 8000 で起動)。構成は以下とほぼ同じです。

![図:対象が VM でも、専用の Ubuntu マシンでも、クラウドのインスタンスでも、まず $DISPLAY が設定されているかを確認します。設定済みなら既存の X11 セッションを使います。未設定なら XFCE と xrdp を入れるか、試験的に Xvfb とウィンドウマネージャー、dbus-run-session を組み合わせます。computer-use-linux はそのセッションの中で 127.0.0.1:5200 にトークン付きで動き、Mac のエージェントは SSH トンネル経由でつなぎます。](https://cdn.prosamik.com/blogs/virtual-machine-mcp-server-linux-test-automation/linux-mcp-target-desktop-choice-diagram-20261214.webp)

## 先に結論

1. ターゲットを決めます。Mac 上の VM か、専用の Ubuntu マシンです。
2. X11 のデスクトップセッションがあることを確認します。ヘッドレスのマシンなら、XFCE と xrdp か仮想ディスプレイを追加します。
3. デスクトップ操作用の MCP サーバー(`computer-use-linux`)を入れ、ループバックに bind してトークンを必須にします。
4. Mac から SSH トンネル経由でつなぎます。
5. きれいな状態をスナップショットかイメージに保存し、エージェントのテストを実行して、スクリーンショットを集め、元に戻します。

## 全体の仕組み

エージェントは Mac に置いたままにします。MCP サーバーは Linux マシンの中で、操作対象のグラフィカルセッションの内側で動かします。エージェントは HTTP で、たいていはトンネル越しにサーバーと通信します。

```text
Mac (agent, MCP client)
   |  SSH tunnel, 127.0.0.1:5200
Linux target (VM or dedicated box)
   |  computer-use-linux mcp --listen 127.0.0.1:5200
X11 desktop session + your app
```

この構成は、ターゲットが何であっても変わりません。VM でも余っているデスクトップ機でもクラウドのインスタンスでも、同じ手順で済むのはそのためです。

## ターゲットを選ぶ

リセットの方法を決めるのはエージェントではなくターゲットです。各選択肢のスナップショットとネットワークについては、確認できたものは公式ドキュメントで調べました。以下の Parallels、VMware Fusion、VirtualBox については一般的な知識で、自分では試していません。

| ターゲット | リセット | Mac からのネットワーク | 備考 |
|---|---|---|---|
| UTM(無料) | `utmctl snapshot`、クローン | Shared Network、`192.168.x.x` | [UTM ガイド](/blogs/utm-mcp-server-linux-test-automation)で解説 |
| Parallels、VMware Fusion | 標準のスナップショット | NAT かホスト専用 | 有料。使っているバージョンが ARM64 の Ubuntu に対応しているか確認 |
| VirtualBox | スナップショット | NAT、ホスト専用 | ARM64 Mac への対応は比較的新しいので要確認 |
| 専用の Ubuntu マシン | ディスクイメージか再インストール | 同じ LAN、ふつうの SSH | 本物のハードウェアとカーネルが使える。スナップショットはない |
| クラウドの Ubuntu インスタンス | イメージかスナップショット | パブリック IP なので SSH トンネルだけ | MCP のポートは絶対に公開しない |

私は Mac のほかに、Linux カーネルで動く専用の Ubuntu マシンも持っています。実機でのテストには向いていますが、リセットに手間がかかるので、壊すテストには VM がおすすめです。

## ステップ 1:マシンにデスクトップを用意する

デスクトップ操作用のサーバーには、動いているグラフィカルセッションが必要です。まず確認しましょう。

```bash
echo $XDG_CURRENT_DESKTOP
echo $DISPLAY
```

どちらも空なら、ヘッドレスのサーバーです。その場合は 2 つの方法があります。

**方法 A:XFCE と xrdp。** 実際のデスクトップが手に入り、RDP でも眺められます。XFCE は軽量な X11 デスクトップで、Microsoft の Ubuntu リモートデスクトップのガイドでもこの方法が使われています。

```bash
sudo apt update
sudo apt install -y xfce4 xfce4-goodies xrdp
echo "xfce4-session" > ~/.xsession
sudo systemctl enable --now xrdp
```

一度 Mac から [RDP from a Mac to Linux](/blogs/rdp-from-mac-to-linux) の手順で接続し、そのセッション内のターミナルから MCP サーバーを起動します。xrdp が作るセッションは独立した X ディスプレイなので、サーバーは SSH ではなく、そのセッションの中で動かす必要があります。

**方法 B:仮想ディスプレイ。** 誰も画面を見ない CI なら、`Xvfb` や `Xvnc` でモニターなしのディスプレイを作れます。たとえば `Xvfb :99 -screen 0 1280x800x24 &` を実行してから `export DISPLAY=:99` とします。素の Xvfb にはウィンドウマネージャーも D-Bus セッションも AT-SPI もありません。`computer-use-linux` が頼るアクセシビリティツリーにはそれらが必要なので、ウィンドウマネージャーとセッションバス(`dbus-run-session`)も起動してください。この組み合わせは試しておらず、上流が対応しているかも確認できていません。実験のつもりで試してください。

## ステップ 2:サーバーを入れて安全に bind する

```bash
sudo apt install -y xdotool wmctrl x11-utils nodejs npm
sudo npm install -g @agent-sh/computer-use-linux
openssl rand -hex 32 > ~/.cul-token && chmod 600 ~/.cul-token
COMPUTER_USE_LINUX_MCP_TOKEN_FILE=$HOME/.cul-token computer-use-linux mcp --listen 127.0.0.1:5200
```

上流の README によると、エンドポイントは `/mcp` で、リクエストには `Authorization: Bearer <token>` が必要です。ループバック以外に bind する場合は `--allowed-host` も必要になります。先に `computer-use-linux doctor | jq .readiness` を実行して、問題があれば直しておきましょう。

Microsoft の Hybrid Computer Use のような stdio 専用のサーバーを使う場合は、起動かブリッジの手順が別に要ります。`supergateway` のドキュメントには `npx -y supergateway --stdio "<cmd>" --outputTransport streamableHttp --port 8000` と書かれています。デスクトップ用のサーバーでは試していません。

## ステップ 3:Mac からつなぐ

```bash
ssh -N -L 5200:127.0.0.1:5200 user@TARGET_IP
```

そのうえで、`linux-vm` のように中身が分かる名前で登録します。SSH の基本は [SSH into a Linux VM from a Mac](/blogs/ssh-into-linux-vm-from-mac) にあります。Windows 向けの同じ方法は [SSH into a Windows VM from a Mac](/blogs/ssh-into-windows-vm-from-mac) にまとめました。

## ステップ 4:ゴールデンイメージを作る

ゴールデンイメージとは、OS、デスクトップセッション、MCP サーバー、テスト対象のアプリだけを入れた、きれいなマシンのことです。テストは毎回ここから始めます。

- アプリと依存パッケージを入れたら、X11 セッションに一度ログインします。
- 画面ロック、スクリーンセーバー、通知を無効にします。エージェントがデスクトップを見失う原因で一番多いのがロック画面です。
- 解像度、テーマ、言語を固定します。レイアウトが変わると、座標指定のクリックが壊れます。
- スナップショットを取ります。専用マシンならディスクイメージを保存します。
- アプリや OS を更新したらイメージを作り直し、日付をメモしておきます。

## ステップ 5:エージェントが実行できるテストを設計する

エージェントは曖昧なゴールが苦手で、短くて確認できる手順が得意です。テストもそう書きましょう。

- 1 つのテストでは 1 つの動作だけを見ます。「プロジェクトを作って保存する」はテストになりますが、「アプリを試す」はなりません。
- 各ステップで期待する証拠を書いておきます。ウィンドウタイトル、ディスク上のファイル、ダイアログの文言などです。
- アプリが公開しているなら、ピクセル指定のクリックよりアクセシビリティツリーの操作(`perform_action`、`set_value`)を選びます。サーバーは両方を備えています。
- ターンの最初に必ず `get_app_state` を呼び、その `snapshot_id` を要素の操作に使います。古い ID は拒否されます。
- ステップごとに合格か不合格かの行を出させ、最初の失敗で止めるようエージェントに伝えます。

## ステップ 6:証拠を集めて不安定さを抑える

各ステップのあとにスクリーンショットを頼みます。サーバーは HTTP 経由でスクリーンショットをインラインで返します。HTTP モードでは `screenshot_file_path` が拒否されるので、保存はエージェント側のクライアントで行います。

不安定さを抑えるには、毎回の実行の前にゴールデンイメージへ戻し、sleep ではなくウィンドウやファイルの出現を待ち、結果を信じる前に各テストを 3 回実行します。たまにしか通らないテストは、テストのほうを直します。待機を足す、セレクターをより具体的にする、解像度を固定する、といった対策です。エージェントに「通るまでリトライして」とは言わないでください。

失敗した実行を残したいときは、[Subclip](subclip:inline-failing-run-clip) が役に立ちます。MCP サーバーをつなげる AI 動画エディターなので、画面録画を切り出してイシュー用のクリップにできます。

## エージェントで試す

```text
Using the linux-vm MCP server:
1. Call get_app_state and take a screenshot of the clean desktop.
2. Launch MyApp and wait for its main window.
3. Perform the "create project" flow with the name "golden-run".
4. After each step, take a screenshot and state what you expected to see.
5. Stop at the first mismatch. Report PASS or FAIL for each step.
Do not install software or change system settings.
```

## トラブルシューティング

| 症状 | 原因 | 対処 |
|---|---|---|
| `Cannot open display` | `DISPLAY` が未設定か、別のセッション | デスクトップセッション内のターミナルからサーバーを起動する |
| xrdp のログインで画面が真っ黒 | セッション開始スクリプトの失敗 | [RDP from a Mac to Linux](/blogs/rdp-from-mac-to-linux) を参照 |
| `doctor` が AT-SPI なしと報告する | 素の Xvfb か、セッションバスがない | ウィンドウマネージャーと `dbus-run-session` を動かすか、XFCE を使う |
| `404 Session not found` | セッションが 1 時間以上アイドルだった | MCP セッションを初期化し直す |
| サーバーから `403` | `--allowed-host` がない、または `Origin` ヘッダーがある | ホスト名を追加するか、ループバックのままトンネルを使う |
| 実行中にエージェントがデスクトップを見失う | 画面ロックかスクリーンセーバー | ゴールデンイメージで両方を無効にする |
| 実行のたびに結果が違う | 実行の間にリセットしていない | 先にゴールデンイメージへ戻す |

## セキュリティ

このサーバーは、クリックや入力、画面の読み取りができます。有効にすれば、シェルコマンドも実行できます。マシン上のものはすべてエージェントに見えると考えてください。

- テストは使い捨てのユーザーで、VM か消してもよいマシンの上で動かします。事前にスナップショットかイメージを取っておきましょう。
- SSH 鍵、ブラウザのセッション、クラウドの認証情報、トークンはターゲットに置かないでください。
- `COMPUTER_USE_LINUX_ENABLE_SHELL` は未設定のままにします。
- `127.0.0.1` に bind し、Bearer トークンを必須にして、SSH でトンネルを張ります。ポート 5200 などの MCP のポートはインターネットに公開しないでください。クラウドインスタンスのパブリックアドレスでも同じです。
- Microsoft の Hybrid Computer Use の README には、信頼できないタスクは専用のデスクトップか使い捨ての VM で実行するよう書かれています。

## よくある質問

### Linux の MCP サーバーには VM が必要ですか?
いいえ。グラフィカルセッションがあれば、専用の Ubuntu マシンでも動きます。VM のいちばんの利点は、リセット用のスナップショットが使えることです。

### ヘッドレスの Ubuntu サーバーでも使えますか?
デスクトップを追加すれば使えます。操作する対象が必要なので、XFCE と xrdp を入れるか、ウィンドウマネージャーとセッションバス付きの仮想ディスプレイを用意してください。

### どのハイパーバイザーがおすすめですか?
スナップショットと、Mac への閉じたネットワークがあればどれでも構いません。この記事では無料の UTM を例にしていますが、MCP の設定は Parallels、VMware Fusion、VirtualBox でも同じです。

### エージェントのテストを再現性のあるものにするには?
毎回ゴールデンイメージから始め、解像度とテーマを固定し、タイマーではなく条件を待ち、各テストを複数回実行します。

### CI でも動かせますか?
仮想ディスプレイと自分で管理できるランナーがあれば、理屈の上では可能です。ただ、私は試していませんし、Xvfb の方法は未検証です。

## 次のステップ

まずは UTM ガイドで手動の実行を 1 回やってから、自動化に進みましょう。[UTM ガイド](/blogs/utm-mcp-server-linux-test-automation)、[Linux MCP サーバーのガイド](/blogs/linux-mcp-server-ubuntu-desktop-control)のほか、Windows と macOS の同じ内容として [Windows 向けの仮想マシン MCP サーバー](/blogs/virtual-machine-mcp-server-windows-test-automation)と [macOS 向け](/blogs/virtual-machine-mcp-server-macos-test-automation)もあります。

テスト自動化の記事を自分で公開しているなら、[Rankizz](rankizz:inline-guide-tracking) で順位と AI 検索での引用を追跡できます。
