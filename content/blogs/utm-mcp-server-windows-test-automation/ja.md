---
title: UTM の MCP サーバーで Windows アプリのテストを自動化する方法
seoTitle: UTM の MCP サーバーで Windows テストを自動化する方法
description: UTM をエージェント向けの Windows MCP サーバー用テスト環境にする手順です。ネットワークモードの選び方、IP の調べ方、スナップショットでのリセット、Mac からの UTM 操作をまとめました。
category: VM テスト自動化
publishedAt: 2026-11-18T01:33:11+05:30
updatedAt: 2026-12-12T15:24:56+05:30
order: 1
readTime: 10 min
primaryKeyword: utm mcp サーバー
keywords: [utm mcp サーバー, utm windows テスト自動化, utmctl, utm スナップショット, utm 共有ネットワーク, windows 11 arm utm]
related: [windows-mcp-server-for-mac-utm-vm, virtual-machine-mcp-server-windows-test-automation, utm-mcp-server-linux-test-automation, utm-mcp-server-macos-test-automation]
subclipBlurb: Subclip は MCP サーバーをつなげる AI 動画エディタです。UTM でのテスト実行を、スクリーンショットの山ではなく短い動画で見せたいときに役立ちます。
rankizzBlurb: Rankizz は、公開したガイドの検索順位と AI 検索での引用状況を、Web アプリ、REST API、MCP サーバーから追跡できます。
---

この記事では、UTM の Windows VM を、エージェント用の再現性あるテスト環境に仕立てる方法を紹介します。ネットワークモードの選び方、ゲストの IP を確実に調べる方法、実行のたびに VM をきれいな状態へ戻す方法、そして Mac のコマンドラインから UTM 自体を操作する方法です。Windows MCP サーバーがすでに VM で動いていることが前提です。まだなら、先に[インストール手順](/blogs/windows-mcp-server-for-mac-utm-vm)を済ませてください。ここで扱うのはサーバーではなく、UTM の話だけです。

Windows 11 ARM のゲスト、共有ネットワーク、MCP サーバー周りは自分で動かして確かめました。以下の `utmctl` と AppleScript の部分は UTM のドキュメントをもとにしていて、そのままのコマンドは実行していません。大事なところでは、そのつど書いておきます。

![図:Windows のテストを回す前に毎回 6 ステップのループを実行します。utmctl で VM を止め、スナップショット clean-with-mcp を復元して起動し直します。次に utmctl ip-address か arp -a でゲストの IP を調べ、curl でポート 8000 を 400 が返るまで確認してから、エージェントにテストプロンプトを実行させます。スナップショットは、Windows にログイン済みで MCP サーバーが動き、アプリは未操作の状態で一度だけ作ります。](https://cdn.prosamik.com/blogs/utm-mcp-server-windows-test-automation/utm-windows-snapshot-test-loop-diagram-20261214.webp)

## 先に結論

1. 特別な理由がなければ共有ネットワーク(Shared Network)を使います。Mac からは `192.168.x.x` のようなアドレスでゲストに届きます。
2. ログイン済みで、Windows MCP サーバーが動いているきれいな状態の VM でスナップショットを取ります。
3. テストを実行する前に、そのスナップショットを復元して VM を起動し、IP を調べて、`curl http://<ip>:8000/mcp` が `400 Bad Request: Missing session ID` を返すことを確認します。
4. エージェントを `http://<ip>:8000/mcp` に向けて、テスト用のプロンプトを実行します。
5. Apple Silicon では Windows 11 ARM を使います。エミュレートした x86 の Windows はかなり遅いです。
6. UTM が Mac のログイン時に起動し、Windows も自動でサインインするようにしておくと、VM が手を触れなくても使える状態になります。

## 検証環境

| 項目 | 値 |
|---|---|
| ホスト | MacBook(macOS)、Apple Silicon |
| ハイパーバイザー | UTM、共有ネットワーク |
| ゲスト | Windows 11 ARM64、共有ネットワーク(`192.168.x.x` のアドレス) |
| MCP サーバー | windows-mcp 0.8.9、ポート 8000 の streamable HTTP |

## UTM のネットワークモードを選ぶ

デフォルトは共有ネットワークがおすすめです。Mac とゲストが直接つながるからです。UTM のドキュメントには 4 つのモードが載っています。

| モード | 動き | 使う場面 |
|---|---|---|
| Shared Network | ホストが通信を中継し、ゲストとホストは設定なしで互いに届きます。UTM は新しい VM にこれを推奨しています。 | Mac にエージェント、VM にサーバーという構成です。私はこれを使いました。 |
| Host Only | Shared に近いですが、ゲストはインターネットに出られません。 | いちばん厳しく隔離したくて、アプリがネット接続を必要としない場合です。 |
| Bridged | 選んだインターフェースとレイヤー 2 でブリッジし、ゲストが LAN 上のアドレスを持ちます。 | ほかのマシンから VM に届かせたい場合です。ドキュメントでは Wi-Fi だと追加の作業が必要とされています。 |
| Emulated VLAN | VM ごとのプライベートなユーザー空間ネットワークで、通信は UTM のプロセスから出ているように見えます。 | Mac からの受信が不要な場合です。今回の用途には向きません。 |

認証のない MCP サーバーなら、Shared か Host Only にしておけばポートが LAN に出ません。Bridged だと LAN に出てしまいます。Host Only には 1 つ注意点があります。Windows からアプリや更新をダウンロードできません。また、ドキュメントによれば Host Only は別のホストネットワークに DHCP がないので、IP を自分で設定する必要があるかもしれません。Host Only は試していません。

## VM のウィンドウを開かずにゲストの IP を調べる

IP は起動のたびに変わることがあるので、実行ごとに調べましょう。Windows の中なら `ipconfig` で分かります。Mac からは、UTM のドキュメントによると `utmctl ip-address` で VM のアドレス一覧が出ます。

```bash
/Applications/UTM.app/Contents/MacOS/utmctl list
/Applications/UTM.app/Contents/MacOS/utmctl ip-address "Windows 11"
```

これらは実行していません。ドキュメントによると `exec` にはゲストエージェントが必要で、Windows のガイドでは SPICE ゲストツールにネットワークドライバーが含まれているので、先にゲストツールを入れてください。環境によって `ip-address` が何も返さない場合は、Mac で `arp -a` を実行して `192.168.x.x` のエントリを探すか、VM に固定アドレスを割り当てます。

そのうえで、エージェントを動かす前にサーバーが起動していることを確かめます。これは気休めではなく関門です。サーバーに届かないテストは、アプリについて何も教えてくれません。

```bash
IP=<vm-ip>
curl -s -o /dev/null -w "%{http_code}\n" http://$IP:8000/mcp
```

私の環境では、ただの GET で `400` が返りました。ここでの `400` は到達できているという意味です。それ以外が返る、またはタイムアウトする場合は、そこで止めて環境を直してください。

## スナップショットでテスト状態をリセットする

スナップショットは、毎回同じ Windows から始めるための仕組みです。Windows にログインしていて、MCP サーバーが動いていて、テスト対象のアプリが入っているものの手つかずの状態で、一度だけ取ります。UTM では VM のメニューからスナップショットを取れます。ドキュメントには `utmctl` の `snapshot` コマンドも載っていて、`create`、`list`、`restore`、`overwrite`、`rename`、`delete`、`scan` があります。"Ubuntu" という VM での例はこうです。

```bash
utmctl snapshot create "Ubuntu" --name "Before update"
utmctl snapshot list "Ubuntu" --json
utmctl snapshot restore "Ubuntu" --snapshot "Before update"
```

VM の名前は自分のものに置き換えてください。Windows ではこれらを実行していませんし、snapshot のサブコマンドは UTM のバージョンによって違うので、先に `utmctl help snapshot` を実行してください。ドキュメントでは、`delete` に確認プロンプトがないと注意されています。

実行ごとのループは、たとえばこうなります。

```bash
UTMCTL=/Applications/UTM.app/Contents/MacOS/utmctl
$UTMCTL stop "Windows 11"
$UTMCTL snapshot restore "Windows 11" --snapshot "clean-with-mcp"
$UTMCTL start "Windows 11"
# wait for Windows to boot and the MCP server to answer
until [ "$(curl -s -o /dev/null -w '%{http_code}' http://$IP:8000/mcp)" = "400" ]; do sleep 5; done
```

VM が動いている間に取ったスナップショットを復元すると、実行中の状態に戻ることがあり、その場合はサーバーがすでに起動しています。再開するのかコールドブートになるのかは、スナップショットの取り方しだいなので、一度試してください。インストール手順で作ったスケジュールタスクはログイン時に起動するので、コールドブートでうまくいくのは Windows が自動でサインインする場合だけです。

## ホストから UTM を操作する

ドキュメントによると、`utmctl` は UTM の AppleScript インターフェースを包んだコマンドラインのラッパーです。ドキュメントで確認したコマンドは `list`、`status`、`start`(`--disposable` を付けると変更を破棄)、`suspend`、`stop`、`ip-address`、`exec`、`snapshot` です。VM は名前か UUID で指定します。すべての機能が自動化から使えるわけではないとも書かれています。

`start --disposable` は覚えておく価値があります。変更を保存せずに VM を動かすので、きれいな状態を保つもう 1 つの方法になります。Windows では試していません。

## Apple Silicon では ARM64 と x86 のどちらを選ぶか

Windows 11 は ARM64 のイメージを使いましょう。UTM の Windows ガイドでは、arm64 は Apple Silicon 用、amd64 は Intel 用とされています。Apple Silicon で x86 をエミュレートすることもできますが、ガイドによるとデフォルトは 1 コアです。エミュレートした複数のコアが実際の 1 コアの上で動くため、無理に増やすと変なクラッシュが起きることがあります。この記事の内容も、サーバーのインストールも、すべて ARM64 で行いました。

制約になるのはアプリのほうです。ARM64 ネイティブのビルドがいちばん快適に動きます。Windows 11 ARM は独自のエミュレーションで多くの x86 アプリも動かせますが、どれが動くかは試していないので、早めにアプリを試してください。x86 専用のドライバーが必要なら、ARM の VM はこの用途に合いません。

## ログイン時に VM をテスト可能な状態にする

自動で起動する必要があるのは 2 つです。VM と、その中のサーバーです。

- Windows の中では、インストール手順で作った `windows-mcp-server` というスケジュールタスクが、ログイン時にサーバーを起動します。それには Windows が自動でサインインしている必要があります。自動サインインはまだ設定していません。これは Windows の設定で、認証情報を保存することになるため、使い捨てのアカウントにしてください。
- Mac 側では、UTM をログイン項目に追加し、ランチエージェントかログインスクリプトから `utmctl start "Windows 11"` で VM を起動します。これはまだ作っていません。上のコマンドを使えば難しくないはずですが、必ず試してください。

持ち歩くノート PC では、この設定は避けましょう。VM が一日中メモリを使い続けます。

## トラブルシューティング

| 症状 | 原因 | 対処 |
|---|---|---|
| 復元後、ゲストの IP への `curl` が止まる | ゲストがまだ起動中か、サーバーのタスクが始まっていない | `until` ループにタイムアウトを付けてポーリングします。 |
| VM は起動しているのに `curl` が止まる | ポート 8000 がブロックされている | インストール手順にある受信のファイアウォールルールを追加します。 |
| 今日はゲストの IP が違う | DHCP のリースが変わった | 実行のたびに調べます(`ipconfig`、`utmctl ip-address`)。 |
| `utmctl ip-address` や `exec` が何も返さない | ゲストエージェントか SPICE ツールが入っていない | Windows に SPICE ゲストツールを入れます。 |
| 初回のサーバー実行で `Microsoft Visual C++ 14.0 or greater is required` | ビルド済みの ARM64 パッケージがない | `--python 3.12 --no-build-package cryptography` を使います。インストール手順を参照してください。 |
| LAN 上のほかの端末からポート 8000 に届く | Bridged モード | Shared か Host Only に切り替えます。 |

## セキュリティ

共有ネットワークなら、認証のない MCP ポートに届くのは自分の Mac とゲストだけです。これが共有ネットワークを使う最大の理由です。Bridged モードではポートが LAN 全体に公開されますし、`--allow-insecure-remote` で起動したサーバーには認証がありません。何かをインストールしたり変更したりしたテストのあとは、必ずスナップショットを復元してください。Windows のユーザーは使い捨てにして、シークレットは VM に入れないでください。ポート 8000 を転送するのも絶対にやめましょう。止めるときは、Windows の中で `Stop-ScheduledTask -TaskName "windows-mcp-server"` を実行するか、Mac から `utmctl stop` を使います。

## エージェントでテストする

リセットのループを回したあと、サーバーを `windows-vm` としてつなげた状態で、これを実行します。

```text
You are testing a Windows app on a clean VM through the windows-vm MCP server.
1. Take a screenshot and confirm the desktop is visible and no other apps are open.
2. Launch Notepad, type "utm test run", take a screenshot, and close it without saving.
3. Output a table: step, expected result, actual result, PASS or FAIL.
Do not use the PowerShell or Registry tools. If any step fails, stop and report the error text.
```

失敗した場面を誰かに見せたいときは、スクリーンショット 10 枚より短い画面録画のほうが伝わります。[Subclip](subclip:inline-test-recording) は AI 動画エディタの中で MCP サーバーをつなげられるので、失敗したステップまでサッと切り出せます。

## よくある質問

### UTM に MCP サーバーはありますか?

私が調べた限りではありません。この構成では MCP サーバーは Windows の中で動き、UTM は `utmctl` や AppleScript で操作する VM のホストです。ここでの「UTM MCP サーバー」は、UTM の VM で動く Windows MCP サーバーのことです。

### MCP には UTM のどのネットワークモードを使えばいいですか?

共有ネットワークです。Mac とゲストが設定なしで互いに届き、ポートも LAN に出ません。ほかのマシンから VM に届かせる必要があるときだけ Bridged を使ってください。

### テストの合間に VM をリセットできますか?

できます。スナップショットを使います。VM がきれいでサーバーが動いている状態で 1 つ取り、実行のたびに復元します。UTM のドキュメントには `utmctl snapshot restore` が載っていますが、Windows では実行していません。

### Apple Silicon では Windows 11 は ARM と x86 のどちらがいいですか?

ARM64 です。UTM 自身のガイドでも arm64 は Apple Silicon 用とされていて、x86 のエミュレーションはデフォルトで 1 コアになります。私のインストールとテストも ARM64 で行いました。

### UTM は VM を自動で起動できますか?

まだ設定していません。ドキュメントに `utmctl start` が載っているので、それを実行するログインスクリプトかランチエージェントが現実的だと思います。サーバーのログイン時タスクを動かすには、Windows の自動サインインも必要です。

## このシリーズについて

開発は Mac でしていますが、リリースするアプリは Windows や Linux でも動かなければなりません。手作業のテストでは、VM を起動して同じ流れをまたクリックし、すべての手順を覚えていることを祈るしかありませんでした。UTM の仮想マシンの中で MCP サーバーを動かせば、Mac 上の AI エージェントに画面、マウス、キーボードを渡せます。エージェントはアプリを起動し、テスト手順に沿って操作し、見たものを報告できます。このシリーズでは、その仕組みをどう作ったかを、実際のコマンドとぶつかったエラーも含めて紹介します。

自分のテストで足りていなかったのが Windows だったので、そこから始めました。Windows は最初から最後まで動いています。Mac 上の Windows 11 VM がログイン時に MCP サーバーを起動し、Mac からローカルネットワーク越しにアクセスできます。ただ、コマンドひとつでは終わりませんでした。デフォルトの Python が Windows ARM 上でパッケージをソースからビルドしようとして失敗し、さらに別のパッケージが C++ リンカーがないせいで失敗しました。Python 3.12 に固定したら直りましたが、そこまで 1 時間ほどビルド失敗を繰り返しました。OpenSSH Server のインストールが終わらなかったときはコマンドを疑いましたが、先に Windows が Windows Update に接続できるかを確認すべきでした。

このシリーズのもとになった学びは 2 つあります。サーバーをログイン時に起動するスケジュールタスクとして動かすと、ただのデモが頼れる仕組みに変わります。そして、デスクトップを操作できるエージェントは聞こえるとおり強力です。サーバーには認証がないので、VM は共有ネットワークに置き、実行のたびに事前にスナップショットを取り、使い捨てのアカウントを使い、ポートは決して転送しないでください。Linux と macOS のガイドは公式ドキュメントをもとに調べたもので、それらのセットアップはまだ実際には動かしていません。

シリーズは次の順に読んでください。

1. Windows: この記事。先に [Windows MCP サーバーのインストール](/blogs/windows-mcp-server-for-mac-utm-vm)を済ませてください。
2. Linux: [UTM の Linux](/blogs/utm-mcp-server-linux-test-automation)と、[Linux MCP サーバーのセットアップ](/blogs/linux-mcp-server-ubuntu-desktop-control)。
3. macOS: [UTM の macOS](/blogs/utm-mcp-server-macos-test-automation)と、[macOS MCP サーバーのセットアップ](/blogs/macos-mcp-server-computer-use)。

## 次のステップ

ハイパーバイザーを複数使っている場合や、CI に組み込みたい場合は、[Windows テスト自動化用の仮想マシン MCP サーバーの作り方](/blogs/virtual-machine-mcp-server-windows-test-automation)を読んでください。この環境の Linux 版と macOS 版は、[UTM の Linux](/blogs/utm-mcp-server-linux-test-automation)と [UTM の macOS](/blogs/utm-mcp-server-macos-test-automation)です。Windows のインストール手順は[メインのガイド](/blogs/windows-mcp-server-for-mac-utm-vm)にあります。
