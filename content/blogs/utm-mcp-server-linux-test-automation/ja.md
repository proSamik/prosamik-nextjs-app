---
title: UTM の MCP サーバーで Linux アプリのテストを自動化する方法
seoTitle: UTM の MCP サーバーで Linux アプリのテストを自動化する方法
description: Apple Silicon の Mac で UTM に Ubuntu ARM64 を立て、デスクトップ操作用の MCP サーバーを入れて、Mac のエージェントから Linux GUI アプリをテストする手順です。
category: VM テスト自動化
publishedAt: 2026-11-18T01:32:37+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 3
readTime: 11 min
primaryKeyword: utm mcp サーバー
keywords: [utm mcp, utm ubuntu 仮想マシン, utm linux ゲスト, apple silicon ubuntu, utmctl スナップショット, mac linux vm テスト自動化]
related: [linux-mcp-server-ubuntu-desktop-control, ssh-into-linux-vm-from-mac, utm-mcp-server-windows-test-automation, utm-mcp-server-macos-test-automation]
subclipBlurb: Subclip は MCP サーバーをつなげる AI 動画エディターです。UTM のテストが失敗した画面録画を短いクリップに切り出して、バグ報告に添えられます。
rankizzBlurb: Rankizz は UTM や MCP の解説記事が検索で上位に出ているか、AI 検索に引用されているかを追跡します。Web アプリ、REST API、MCP に対応しています。
---

このガイドを終えると、Apple Silicon の Mac で UTM 上の Ubuntu ゲストを起動し、その中でデスクトップ操作用の MCP サーバーを動かして、Mac 側のエージェントに Linux の GUI アプリを開かせ、操作を一通り試して合否を報告させるところまでできます。内容は UTM に特化しています。サーバーの一般的なインストール方法や Linux 向け MCP の選択肢は、先に[Linux MCP サーバーのガイド](/blogs/linux-mcp-server-ubuntu-desktop-control)を読んでください。ほかのハイパーバイザーについては[仮想マシンのガイド](/blogs/virtual-machine-mcp-server-linux-test-automation)を参照してください。

これは調べてまとめたガイドで、実体験の失敗談ではありません。コマンドは UTM のドキュメントと `computer-use-linux` の README を 2026-11-17 に確認したものです。この Linux 構成はまだ実際に動かしていません。動かしたのは Windows 版です。UTM 上の Windows 11 ARM64 ゲストを Shared Network(`192.168.x.x` のアドレス)につなぎ、`windows-mcp` をポート 8000 で動かしました。以下の Linux の流れも、その形に沿っています。

![図:Mac では Claude Code の linux-vm エントリが Bearer トークン付きで、ポート 5200 の ssh -N -L トンネルを通ります。UTM（QEMU バックエンド、共有ネットワーク）の中では、127.0.0.1:5200 で待ち受ける computer-use-linux に届きます。このサーバーが Ubuntu on Xorg セッションの MyApp を操作し、その下にゲストツールと Ubuntu 24.04 ARM64 があります。毎回の実行後に utmctl でスナップショット clean-mcp-ready を復元します。](https://cdn.prosamik.com/blogs/utm-mcp-server-linux-test-automation/utm-ubuntu-guest-mcp-stack-diagram-20261214.webp)

## 先に結論

1. UTM で Shared Network の Ubuntu 24.04 ARM64 VM を作る。
2. `spice-vdagent`、`openssh-server`、`xdotool`、`wmctrl`、`x11-utils` を入れる。
3. 「Ubuntu on Xorg」でログインする。
4. `@agent-sh/computer-use-linux` を入れ、トークンを付けて `computer-use-linux mcp --listen 127.0.0.1:5200` を起動する。
5. `utmctl` で VM のスナップショットを取る。
6. Mac から `ssh -N -L 5200:127.0.0.1:5200 user@VM_IP` でトンネルを張り、クライアントの接続先を `http://127.0.0.1:5200/mcp` にする。

## VM を作る前に決めておくこと

Apple Silicon では、x86 をエミュレートせず、ARM64 の Ubuntu イメージを仮想化して使います。UTM ならエミュレーションでも動きますが、かなり遅くなります。GUI テストはただでさえ時間がかかるので、避けたほうが無難です。アプリが x86 専用なら、まず ARM64 ビルドで試してください。

UTM にはバックエンドが 2 つあります。UTM のドキュメントとコミュニティの報告をもとにした比較です。

| バックエンド | 向いている用途 | 注意点 |
|---|---|---|
| QEMU | ディスプレイ設定、SPICE ツール、USB など機能が一番広い | 設定が少し増える |
| Apple Virtualization | 設定が簡単で、ネイティブに近い速度 | UTM が実験的機能としている。QEMU 固有のデバイス設定は使えない |

私は QEMU から始めます。UTM の Linux ゲストのページによると、SPICE エージェントで QEMU は動的な解像度変更に対応し、クリップボード共有は両方のバックエンドで使えます。ベンチマークでは Ubuntu の起動も CPU 性能もどちらも似た結果でしたが、1 か所の検証なので目安程度に見てください。

Ubuntu Desktop の ARM64 ISO は、リリースによって用意があったりなかったりします。お使いのリリースで見つからなければ、ARM64 の Server ISO を入れて `sudo apt install xfce4` するのが定番の手です。現在どのリリースに Desktop の ARM64 ISO があるかまでは確認していません。

## ステップ 1:Ubuntu の VM を作る

UTM で VM を作り、ARM64 の ISO をマウントして、メモリ 4 GB 以上、ディスク 40 GB 以上を割り当て、インストーラーを最後まで進めます。ユーザー名は `testuser` のような使い捨てのものにします。ネットワークは Shared Network のままにしてください。

UTM のネットワークのページによると、Shared Network ではホストが通信を直接ルーティングするので、ゲストとホストのサービスが互いに届きます。新しい VM にはこれが推奨されています。IP の範囲は書かれていませんが、実際には Windows VM と同じ `192.168.x.x` になります。

## ステップ 2:ゲストツールを入れる

ゲストの中で、SPICE エージェントと SSH サーバーを入れます。

```bash
sudo apt update
sudo apt install -y spice-vdagent qemu-guest-agent openssh-server
```

`spice-vdagent` は、UTM のドキュメントでクリップボード共有に使うと書かれているものです。`qemu-guest-agent` は時刻同期とスクリプト実行に使え、`utmctl exec` にはゲストエージェントが必要です。入れたら一度再起動します。Mac でテキストをコピーして、ゲストに貼り付けられるか確かめましょう。

## ステップ 3:ログイン時に Ubuntu on Xorg を選ぶ

ログアウトし、ユーザー名をクリックして、歯車アイコンから「Ubuntu on Xorg」を選びます。そのあと確認します。

```bash
echo $XDG_SESSION_TYPE   # expect: x11
echo $DISPLAY            # expect: :0 or similar
```

Ubuntu 25.10 以降は GNOME の Xorg セッションが削除されたため、歯車のメニューに出てきません。Ubuntu 24.04 LTS を使うか、XFCE を入れてそのセッションを選んでください。

## ステップ 4:VM の IP を調べる

ゲストの中か、Mac から `utmctl` で調べます。

```bash
ip -br addr
utmctl ip-address "Ubuntu"
```

`192.168.x.x/24` のようなアドレスが出るはずです。UTM のドキュメントには `ip-address` が載っていますが出力例はないので、`ip -br addr` の結果と見比べてください。再起動でアドレスが変わることがあるので、固定するか、毎回確認します。

## ステップ 5:MCP サーバーを入れて起動する

```bash
sudo apt install -y xdotool wmctrl x11-utils nodejs npm
sudo npm install -g @agent-sh/computer-use-linux
computer-use-linux setup
computer-use-linux doctor | jq .readiness
```

デスクトップセッション内のターミナルで、トークンファイルを指定して起動します。

```bash
openssl rand -hex 32 > ~/.cul-token && chmod 600 ~/.cul-token
COMPUTER_USE_LINUX_MCP_TOKEN_FILE=$HOME/.cul-token computer-use-linux mcp --listen 127.0.0.1:5200
```

README によると、エンドポイントは `/mcp` で、Bearer トークンなしのクライアントには 401 が返ります。ポートは平文の HTTP なので、`0.0.0.0` にバインドせず、ループバックにバインドしてトンネルします。VM のアドレスにバインドする場合は、README により、クライアント名ごとに `--allowed-host` が必要です。

## ステップ 6:テストの前にスナップショットを取る

UTM のスクリプティングのドキュメントには、次の `utmctl` コマンドがあります。

```bash
utmctl snapshot create "Ubuntu" --name "clean-mcp-ready"
utmctl snapshot list "Ubuntu" --json
utmctl snapshot restore "Ubuntu" --snapshot "clean-mcp-ready"
```

サーバーが動いたあと、エージェントが何かに触る前にスナップショットを取ります。実行のたびに復元します。お使いの UTM のバージョンに `utmctl snapshot` がなければ、UTM ウィンドウのスナップショット機能を使うか、VM を複製してください。スナップショットの対応状況はバックエンドごとに違うようですが、そこは確認していません。頼る前に一度復元を試しておきましょう。

## ステップ 7:Mac から接続する

Mac からトンネルを開きます。SSH の設定は[Mac から Linux VM に SSH 接続する方法](/blogs/ssh-into-linux-vm-from-mac)にあります。

```bash
ssh -N -L 5200:127.0.0.1:5200 <user>@<vm-ip>
curl -i http://127.0.0.1:5200/mcp
```

`401` が返れば成功です。Windows 構成では、同じ確認の結果は `400 Bad Request: Missing session ID` でした。続いて `linux-vm` という名前でクライアントを登録します。

```bash
claude mcp add --transport http linux-vm http://127.0.0.1:5200/mcp --header "Authorization: Bearer YOUR_TOKEN"
```

## ステップ 8:Linux GUI アプリのテストを実行する

まずゲストにテスト対象のアプリを入れておきます。そのうえで次のプロンプトを貼り付けます。

```text
Using the linux-vm MCP server, test MyApp:
1. Call get_app_state, then launch MyApp.
2. Wait for its main window with list_windows.
3. Create a new project named "mcp-smoke".
4. Click Save and wait for the success message.
5. Take a screenshot after each step.
6. Report PASS or FAIL per step, with the screenshot taken at the failing step.
Do not open a browser, change settings, or touch files outside the project folder.
```

実行ごとにスナップショットを復元して、3 回回します。結果がぶれるなら、原因はエージェントではなくテスト側の不安定さです。

証拠を残したいなら、[Subclip](subclip:inline-test-run-clip) は AI エディターの中で MCP サーバーをつなげられます。失敗した実行を短いクリップに切り出すのに、AI 動画エディターは悪くない選択です。

## トラブルシューティング

| 症状 | 原因 | 対処 |
|---|---|---|
| `ssh: connect to host <vm-ip> port 22: Connection refused` | `ssh` サービスが未インストール、または起動していない | `sudo apt install openssh-server` を実行し、`sudo systemctl enable --now ssh` |
| `ssh: connect to host ... Operation timed out` | IP が違う、または VM が一時停止中 | ゲストで `ip -br addr` をもう一度実行する |
| クリップボードが同期されない | `spice-vdagent` がない、または動いていない | インストールして再起動する |
| 解像度が小さいまま | QEMU の動的解像度には SPICE エージェントが必要 | `spice-vdagent` を入れる。GPU アクセラレーション対応のディスプレイカードも試す |
| 歯車メニューに「Ubuntu on Xorg」がない | Ubuntu 25.10 以降で GNOME の Xorg セッションが廃止された | 24.04 LTS か XFCE を使う |
| `utmctl exec` が失敗する | ゲストエージェントがない | `qemu-guest-agent` を入れる |
| curl で `401` が返る | Bearer トークンがない | 想定どおり。クライアントはトークンを送る必要がある |
| デスクトップの描画が崩れる | UTM では Linux デスクトップで Vulkan が使えない | UTM のドキュメントどおり VirGL ドライバーを使う |

## セキュリティ

エージェントはゲストのデスクトップ上で、クリックも入力も、画面に見えるものの読み取りもできます。サンドボックスは VM です。その前提を崩さないでください。

- 先にスナップショットを取り、実行のたびに復元する。
- 使い捨てのユーザーを使う。SSH 鍵、ブラウザのセッション、トークンをゲストに置かない。
- `COMPUTER_USE_LINUX_ENABLE_SHELL` は有効にしない。サーバーのユーザーの全権限で動き、有効だと HTTP モードは起動を拒否します。
- サーバーはゲスト内のループバックに置き、トンネルで入る。ポートをルーターや LAN に転送しない。
- 共有フォルダーとクリップボード同期は境界をあいまいにします。要らない共有ディレクトリはオフにします。

## よくある質問

### UTM に MCP サーバーはありますか？
UTM 自体には付属していません。`computer-use-linux` のようなデスクトップ操作用の MCP サーバーを Linux ゲストの中で動かし、Mac から接続します。起動、停止、スナップショットはホスト側の `utmctl` で扱えます。

### Ubuntu には QEMU と Apple Virtualization のどちらを使うべきですか？
SPICE ツールとディスプレイ設定が使える QEMU から始めるのがおすすめです。Apple Virtualization は簡単で速いですが、UTM では実験的機能とされていて、QEMU 固有の設定は効きません。

### Ubuntu VM の IP は何になりますか？
Shared Network なら、通常は `192.168.x.x` です。ゲストで `ip -br addr` を実行するか、`utmctl ip-address` で確認してください。

### Apple Silicon の Mac で x86 の Linux アプリは動かせますか？
UTM は x86 をエミュレートできますが、遅くなります。ARM64 のゲストと、アプリの ARM64 ビルドを使うほうがおすすめです。

### テストの合間に VM をリセットするには？
スナップショットかクローンを作り、`utmctl snapshot restore` で復元します。頼る前に一度復元を試してください。

## 次のステップ

サーバーの選択肢は[Linux MCP サーバーのガイド](/blogs/linux-mcp-server-ubuntu-desktop-control)、テストの設計は[仮想マシンのガイド](/blogs/virtual-machine-mcp-server-linux-test-automation)を読んでください。同じ流れの Windows 版は [UTM MCP サーバーで Windows のテストを自動化](/blogs/utm-mcp-server-windows-test-automation)、macOS 版は [UTM MCP サーバーで macOS のテストを自動化](/blogs/utm-mcp-server-macos-test-automation)です。

こうしたガイドが検索で上位に出ているか、AI の回答に引用されているかを調べるには、キーワードと AI 検索の引用を追跡できる [Rankizz](rankizz:inline-guide-tracking) が使えます。
