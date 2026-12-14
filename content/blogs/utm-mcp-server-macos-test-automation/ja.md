---
title: UTM MCP サーバーで macOS アプリのテストを自動化する方法
seoTitle: UTM MCP サーバーで macOS アプリのテストを自動化する方法
description: UTM で macOS ゲストを動かし、SSH を有効にして macOS MCP サーバーを入れ、権限は最初に一度だけ手動で付与。ホスト側のエージェントからアプリテストを実行する手順です。
category: VM テスト自動化
publishedAt: 2026-11-18T01:32:30+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 2
readTime: 11 min
primaryKeyword: utm mcp サーバー
keywords: [utm macos 仮想マシン, mac で macos 仮想マシン, utm macos ゲスト, vm 内 macos mcp, apple virtualization framework, utm ssh macos]
related: [macos-mcp-server-computer-use, virtual-machine-mcp-server-macos-test-automation, utm-mcp-server-windows-test-automation, utm-mcp-server-linux-test-automation]
subclipBlurb: Subclip は MCP サーバーに接続できる AI 動画エディタで、macOS アプリもあります。エージェントのテスト実行を録画して、失敗したステップだけの短いクリップにしたいときに便利です。
rankizzBlurb: Rankizz は、技術ガイドが「utm macos vm」などのキーワードで上位に表示されているか、AI 検索にどう引用されているかを追跡できます。Web アプリ、REST API、MCP から使えます。
---

この記事では、Apple Silicon の Mac で UTM を使って macOS を動かし、そのゲストに macOS MCP サーバーを入れて、ホスト側のエージェントからゲスト内のアプリをテストする方法を紹介します。エージェントがクリックするのは、使い捨ての macOS の中だけです。普段使っているデスクトップは触られません。

この構成そのものは、まだ実際には試していません。UTM、Apple、MCP サーバーについての内容は上流のドキュメントによるもので、2026-11-17 に確認しました。一方、Windows 版(macOS ホスト、UTM、Windows 11 ARM64 ゲスト)は実際に試していて、ホストとゲストをつなぐ考え方は同じです。その話は [UTM MCP server for Windows test automation](/blogs/utm-mcp-server-windows-test-automation) にまとめています。

![図:UTM の macOS ゲストを、エージェントが使える VM にするまでの 6 ステップです。Virtualization で macOS 12+ の VM を作り、使い捨てユーザーを用意してリモートログイン（Remote Login）をオンにし、SSH から localhost で macos-mcp を起動します。アクセシビリティ（Accessibility）と画面収録（Screen Recording）は SSH では許可できないので、ゲストの GUI で一度だけ許可します。VM をスナップショットかクローンでゴールデンコピーにし、ホストからポート 8000 をトンネルして Claude Code に macos-vm を追加します。](https://cdn.prosamik.com/blogs/utm-mcp-server-macos-test-automation/utm-macos-guest-mcp-setup-diagram-20261214.webp)

## 先に結論

1. UTM で macOS の VM を作ります(Virtualization、macOS 12+)。最新の IPSW は自動でダウンロードされます。
2. セットアップを終えて使い捨てユーザーを作り、System Settings > General > Sharing で **Remote Login** を有効にします。
3. ゲストの IP(Shared Network なら、たいてい `192.168.x.x`)を調べて、ホストから SSH で接続します。
4. ゲストに `uv` を入れて、`uvx macos-mcp serve` を実行します。
5. ゲストの GUI で、サーバーを起動するアプリに **Accessibility** と **Screen Recording** を許可します。この手順は省略できず、SSH 越しにもできません。
6. VM のスナップショットを取り、ホストのエージェントにサーバーを登録して、テスト用のプロンプトを実行します。

## 必要なもの

| 項目 | 要件 |
|---|---|
| ホスト | Apple Silicon の Mac。UTM のドキュメントによると、macOS ゲストには macOS 12 以上の Apple Silicon ホストが必要です |
| ハイパーバイザー | UTM(Apple Virtualization バックエンドを使用。macOS ゲストはエミュレーションされません) |
| ゲスト | macOS(UTM が IPSW としてダウンロードします) |
| ディスク | 数十 GB は見ておきましょう。目安として、Tart の macOS ベースイメージは約 25 GB です |
| ゲスト内の MCP サーバー | `macos-mcp`(CursorTouch)。Python 3.11+ と uv が必要です |
| ホスト側クライアント | Claude Code または Cursor |

使い始める前に、制限を確認しておきましょう。

- **同時に動かせる VM は 2 台まで。** Apple のライセンスでは、開発とテスト用に Mac 1 台あたり最大 2 つまで追加の macOS を動かせます。Apple DTS のエンジニアが開発者フォーラムで、Virtualization framework は macOS VM を 2 台までに制限していて、3 台目は起動に失敗すると書いています。最新のライセンス文面は自分では確認していません。
- **UTM の機能制限。** UTM の macOS ゲストのドキュメントによると、クリップボード共有は macOS 15+、動的なディスプレイ解像度は 14+、セーブステートは 14+、スナップショットと使い捨てモードは macOS 27+ が必要です。古いホストでは、代わりにクローンを使うつもりでいてください。
- **未確認のもの。** GPU パススルー(なしと考えてください。ゲストは Apple の準仮想化グラフィックスを使います)と、ゲストでの iCloud サインインの挙動です。ローカルアカウントを使い、Apple ID はスキップして試してください。

## UTM で macOS の VM を作る

作成時は Emulate ではなく Virtualization を選びます。UTM で Create a New Virtual Machine を選び、Virtualization、macOS 12+ の順に進みます。どちらも表示されない場合、UTM には、お使いのシステムは macOS ゲストに対応していないと表示されます。

IPSW を指定しなければ、UTM が最新の対応 macOS を自動でダウンロードしてくれて、ドキュメントでもこちらが推奨されています。サードパーティのサイトから IPSW を用意することもできますが、そのファイルの安全性を UTM は保証しません。

メモリと CPU を設定して VM を起動し、macOS のセットアップを進めます。デスクトップが表示されれば OK です。使い捨てユーザー(たとえば `testuser`)を作り、Apple ID はスキップしてください。

## Remote Login を有効にして IP を調べる

Remote Login は macOS の SSH サーバーです。ゲストで有効にして、ホストから SSH 接続すれば、クリックしなくてもコマンドを実行できます。

ゲストで System Settings > General > Sharing > Remote Login をオンにして、テスト用ユーザーを許可します。

ゲストのターミナルで、アドレスを調べます。

```bash
ipconfig getifaddr en0
```

UTM が使う Shared Network では、ゲストは通常 `192.168.x.x` に入ります。そのあと、ホストから接続します。

```bash
ssh testuser@<vm-ip>
```

ホストキーを承認すると、シェルのプロンプトが表示されるはずです。エージェントがパスワードなしで接続できるように、鍵もコピーしておきます。

```bash
ssh-copy-id testuser@<vm-ip>
```

Windows と Linux の場合は、[SSH into a Windows VM from Mac](/blogs/ssh-into-windows-vm-from-mac) と [SSH into a Linux VM from Mac](/blogs/ssh-into-linux-vm-from-mac) を見てください。

## ゲストに macOS MCP サーバーを入れる

まず uv を入れて、サーバーを stdio で起動し、動くことを確認します。以下のコマンドは `macos-mcp` の README にあるものです。

```bash
# inside the guest, over SSH
curl -LsSf https://astral.sh/uv/install.sh | sh
uvx macos-mcp serve
```

プロセスが起動して待機状態になれば OK です。ホストから接続できるようにするには、ゲストのループバックで streamable HTTP として起動します。

```bash
uvx macos-mcp serve --transport streamable-http --host localhost --port 8000
```

ポート 8000 をネットワークに公開せず、`localhost` のまま、ホストから SSH トンネル経由でつなぎましょう。

```bash
ssh -N -L 8000:localhost:8000 testuser@<vm-ip>
```

次に、ホスト側でエンドポイントを確認します。Windows-MCP では `curl -v http://<ip>:8000/mcp` が `400 Bad Request: Missing session ID` を返し、エンドポイントに到達できていることが確認できました。streamable HTTP の MCP エンドポイントなら同じような 4xx が返ると思いますが、`macos-mcp` の実際のレスポンスはまだ見ていません。

```bash
curl -v http://localhost:8000/mcp
```

## Accessibility と Screen Recording を GUI で一度だけ許可する

ここが一番の落とし穴です。この 2 つの権限は、macOS ではスクリプトから付与できません。ゲストのグラフィカルなデスクトップで、一度だけ手動で許可します。

UTM の VM ウィンドウ(または画面共有)を開き、System Settings > Privacy & Security で次を有効にします。

- サーバーを起動するアプリの **Accessibility**(Terminal から起動するなら Terminal。上流の README では Python と uv も対象です)。
- 同じアプリの **Screen Recording**。

許可したら、ターミナルを再起動してください。上流によると、`macos-mcp` v0.3.10 以降は起動時に Accessibility の許可を求めるので、そのプロンプトは SSH セッションではなく、ゲストの GUI に表示されます。

ヘッドレスで使うときに厄介なのは、TCC の許可が保護されたデータベースに保存されているからです。企業向けのツールなら管理プロファイルで一部の権限を事前承認できますが、調べた範囲では、Screen Recording はこの方法で黙って許可することは基本的にできず、ユーザーの承認が必要です。デバイス管理のない素の VM には、そうした手段がありません。どちらの権限も、コマンドラインで付与できる公式の方法は見つからなかったので、VM イメージごとに一度は手動で作業する前提で考えましょう。`tccutil reset` は許可を消すだけで、追加はできません。

許可し終わったら、VM のスナップショットかクローンを取っておけば、二度とやり直さずに済みます。次の記事では、[ハイパーバイザーをまたぐゴールデンイメージ](/blogs/virtual-machine-mcp-server-macos-test-automation)を取り上げます。

## VM のスナップショットかクローンを取る

権限を付与して、ゲストが何もしていない状態でスナップショットを取ります。UTM の macOS ゲストのドキュメントでは、スナップショットと使い捨てモードの対応は macOS 27 からとなっているので、それより古いホストでは、UTM の VM メニューから VM をクローンしてください。実行にはクローンを使い、元の VM はゴールデンコピーとして残しておきます。

## ホストのエージェントから macOS アプリのテストを実行する

トンネル経由のエンドポイントを、操作対象が分かる名前でホスト側のクライアントに登録します。Windows 用は `windows-vm` にしているので、ここでは `macos-vm` にします。

```bash
claude mcp add --transport http macos-vm http://localhost:8000/mcp
```

`--transport http` は、Claude Code で HTTP の MCP サーバーを追加する標準のフラグです。URL は先ほどのトンネルです。続けて、範囲を絞ったテストをエージェントに依頼します。

```text
Use only the macos-vm MCP server. Do not touch my host machine.
1. Take a screenshot and list open windows.
2. Open MyApp from /Applications.
3. Create a project named "UTM macOS test", enter sample data and save it.
4. Confirm the success message appears. Take a screenshot as evidence.
5. Report PASS or FAIL per step, with the screenshot description.
Stop and report if you hit a password or system dialog.
```

ホストはそのままで、VM のウィンドウ内でアプリが開くのが見えるはずです。実行を動画に残したいなら、[Subclip](subclip:inline-test-recording) が使えます。MCP サーバーに接続できる AI 動画エディタで、macOS アプリもあるので、UTM ウィンドウの録画から、失敗したステップだけの短いクリップを作れます。

## トラブルシューティング

| エラーや症状 | 原因 | 対処 |
|---|---|---|
| UTM に「Virtualization」や「macOS 12+」の選択肢が出ない | ホストが Apple Silicon ではない、または古い | UTM のドキュメントのとおり、macOS 12+ の Apple Silicon Mac を使う |
| 3 台目の macOS VM が起動しない | Virtualization framework の 2 台制限 | 先に別の macOS VM を停止する |
| `ssh: connect to host ... port 22: Connection refused` | Remote Login がオフ | ゲストの Sharing で有効にする |
| `Permission denied (publickey,...)` | ユーザーが許可されていない、または鍵をコピーしていない | Remote Login でユーザーを許可して、`ssh-copy-id` を実行する |
| スクリーンショットが真っ白 | ゲストで Screen Recording が許可されていない | ゲストの GUI で許可して、ターミナルを再起動する |
| クリックしても何も起きない | Accessibility が許可されていない | Terminal、Python、uv に許可する |
| 権限チェックが誤って失敗する | 親プロセスがすでに権限を持っている | `MACOS_MCP_SKIP_PERMISSION_CHECK=1`(README) |
| `curl: (7) Failed to connect to localhost port 8000` | トンネルかサーバーが起動していない | サーバーを起動してから、`ssh -L` トンネルを張る |
| スナップショットがない | UTM のスナップショットは macOS 27 以降のみ対応 | 代わりに VM をクローンする |

## セキュリティ

安全の境界は VM なので、そこは崩さないようにしましょう。Accessibility と Screen Recording を持つエージェントは、そのゲスト内のあらゆる操作ができます。

- 実行のたびに事前にスナップショットかクローンを取り、終わったら破棄します。
- 使い捨てのローカルユーザーを使います。Apple ID でのサインインや、実在するアカウントの追加はしないでください。
- MCP のポートは公開しません。ゲストでは `localhost` にバインドして、SSH トンネルを使います。
- テストに必要がなければ、ホストのフォルダのマウントやクリップボード共有はしません。
- Remote Login はテスト用ユーザーだけに限定して、鍵認証にします。
- パスワードや認証のダイアログでは止まるよう、エージェントに伝えておきます。これらのサーバーは、そもそもそのダイアログを操作できません。

## よくある質問

### Apple Silicon の UTM で macOS の VM は動かせますか?
はい。新規 VM のウィザードで Virtualization と macOS 12+ を選びます。最新の IPSW は UTM がダウンロードしてくれます。ホストは Apple Silicon である必要があります。

### macOS の VM は同時に何台まで動かせますか?
2 台までです。Apple のライセンスでは、開発とテスト用に Mac 1 台あたり 2 つまで追加のコピーが認められていて、Apple DTS のエンジニアが開発者フォーラムで書いているとおり、Virtualization framework も 2 台を上限にしています。

### SSH 経由で Accessibility と Screen Recording を許可できますか?
調べた範囲では、公式にサポートされた方法はありません。ゲストの GUI の Privacy & Security で一度だけ許可して、そのあと VM のスナップショットかクローンを取れば、許可したまま使い回せます。

### UTM は macOS ゲストのスナップショットに対応していますか?
UTM のドキュメントによると、macOS ゲストのスナップショットと使い捨てモードには macOS 27 以降が必要です。それより前のバージョンでは、代わりに VM をクローンしてください。

### MCP のポートを VM のネットワークに公開してもいいですか?
いいえ。ゲストでは `localhost` で待ち受けて、`ssh -L` でトンネルをつなぎます。ポートに届く人なら誰でも、その VM を操作できてしまいます。

## 次のステップ

ほかのゲストでも、同じ流れを試してみてください。[Windows](/blogs/utm-mcp-server-windows-test-automation) と [Linux](/blogs/utm-mcp-server-linux-test-automation) があります。ホスト側については、[macOS MCP サーバーのセットアップ方法](/blogs/macos-mcp-server-computer-use)を見てください。自分で記事を公開したら、[Rankizz](rankizz:inline-guide-tracking) で「utm macos vm」などのキーワードの順位や、AI 検索での引用を追跡できます。
