---
title: 仮想マシン MCP サーバーで Windows のテストを自動化する方法
seoTitle: 仮想マシン MCP サーバーで Windows アプリをテストする方法
description: ハイパーバイザーを問わず、エージェントに Windows アプリをテストさせる構成を解説します。全体設計、テストケースの書き方、ゴールデンイメージ、GUI エージェントの限界までまとめました。
category: VM テスト自動化
publishedAt: 2026-11-18T01:31:51+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 7
readTime: 11 min
primaryKeyword: 仮想マシン MCP サーバー
keywords: [仮想マシン MCP サーバー, Windows VM テスト自動化, AI エージェント GUI テスト, ゴールデンイメージ, Parallels UTM VMware Fusion 比較, Hyper-V MCP]
related: [windows-mcp-server-for-mac-utm-vm, utm-mcp-server-windows-test-automation, virtual-machine-mcp-server-linux-test-automation, virtual-machine-mcp-server-macos-test-automation]
subclipBlurb: Subclip は MCP サーバーをつなげる AI 動画エディターです。エージェントのテストが失敗したら、その場面を短いクリップにしてバグ報告に添付できます。
rankizzBlurb: Rankizz は、公開した記事の検索順位と AI 検索での引用を、Web アプリ、REST API、MCP サーバーから追跡できます。
---

この記事で扱うのは、特定のツールの導入手順ではなく、テスト環境の設計です。最終的に手元に残るのは、どのハイパーバイザーでも使える構成です。エージェントはホスト側で動かし、Windows VM 内のサーバーと MCP over HTTP で通信します。実行のたびに正常なイメージへ戻し、スクリーンショット付きの合否レポートを出力します。実際にインストールして動かしたのは、Mac 上の UTM に入れた Windows-MCP だけです。その手順は[インストールガイド](/blogs/windows-mcp-server-for-mac-utm-vm)に、UTM 固有の操作は [UTM の記事](/blogs/utm-mcp-server-windows-test-automation)にまとめています。ここでは Parallels、VMware Fusion、Hyper-V、クラウド VM にも通用する話に絞ります。

![図:エージェントホスト（Mac か CI ランナー）には、エージェントとモデルの認証情報、テストプロンプトと期待結果、レポート、ハイパーバイザーの操作が置かれます。ホストは Windows VM 内の Windows-MCP サーバーと HTTP 上の MCP で通信し、サーバーがテスト対象アプリと入力ファイルを操作してスクリーンショットを返します。毎回の実行前にホストがゴールデンイメージを復元します。自動サインイン、ログイン時にサーバー起動、更新は一時停止、秘密情報なしの状態です。](https://cdn.prosamik.com/blogs/virtual-machine-mcp-server-windows-test-automation/windows-vm-mcp-host-guest-split-diagram-20261214.webp)

## 先に結論

1. 起動、停止、スナップショットを CLI で操作でき、ホストから届くネットワークを持つハイパーバイザーを選びます。
2. Windows のゴールデンイメージを 1 つ作ります。OS、テスト対象のアプリ、ログイン時に起動する MCP サーバー、使い捨てのユーザーを入れて、スナップショットを取ります。
3. エージェントは VM ではなくホストで動かします。接続先は `http://<vm-ip>:<port>/mcp` です。
4. 実行のたびに、ゴールデンイメージを復元して起動し、サーバーが応答するまで待ちます。そして決まったプロンプトでテストを回し、レポートとスクリーンショットを保存して停止します。
5. 失敗は「判定」ではなく、人が見て確かめる結果として扱います。信じる前に 1 回再実行します。

## 全体の仕組み

エージェントのホストがストリーミング HTTP 経由で MCP を呼び出し、VM 内のサーバーが実際にクリックします。

```text
agent host (Mac, CI runner)
   |  MCP over streamable HTTP  (http://<vm-ip>:8000/mcp)
   v
Windows VM (golden image, restored each run)
   |  Windows-MCP server: Screenshot, Click, Type, App ...
   v
app under test
```

エージェントをホストに置くのは、認証情報もリポジトリもモデルへのアクセス権もホストにあるからです。VM にそれらを置いてはいけません。VM にあるのはアプリとデスクトップだけです。エージェントが VM にログインするのは、MCP ツールを使うときだけで十分です。

私が実際に動かしたのは、MacBook のホスト、UTM、UTM の Shared Network(`192.168.x.x` のアドレス)につないだ Windows 11 ARM のゲストという構成です。サーバーはポート 8000 で動く `windows-mcp 0.8.9` で、`/mcp` に GET すると `400 Bad Request: Missing session ID` が返ってきました。これでホストから VM までの経路が通っているとわかります。他のハイパーバイザーについて以下に書いたことは、一般的な知識とベンダーのドキュメントに基づくもので、自分で動かした結果ではありません。

## ハイパーバイザーを選ぶ

ブランドではなく、自動化したいこととホストの環境で選びます。

| 選択肢 | 向いている場面 | 注意点 |
|---|---|---|
| UTM (Mac) | 無料。Apple Silicon で Windows 11 ARM を動かせて、`utmctl` でスクリプトも書ける | x86 の Windows はエミュレーションで遅い。私が使ったのはこれ |
| Parallels Desktop (Mac) | 完成度が高く、Windows との相性もよい。コマンドラインツールあり | 有料。この用途では未使用 |
| VMware Fusion (Mac) | 使い慣れた VM の操作感。コマンドラインツールあり | ライセンス。この用途では未使用 |
| Hyper-V (Windows ホスト) | Windows のホストや CI ランナー向け。チェックポイントが使える | Windows のホストが必要。私は未検証 |
| クラウドの Windows VM | 再現しやすく、手元のリソースを使わず、CI でも動く | 稼働中は課金される。ネットワークの制限もしっかり必要。私は未検証 |

どれを選ぶにしても、決める前にドキュメントで次の 4 点を確かめてください。スクリプトから起動と停止ができるか。スクリプトからスナップショットの取得と復元ができるか。ホストからゲストのポートに届くか。アプリに必要な Windows のアーキテクチャで動くか。どれか 1 つでも「GUI からしかできない」なら、無人運転はできません。

## ゴールデンイメージを設計する

ゴールデンイメージは、その中では絶対にテストしないスナップショットです。実行のたびにそのコピーから始めるので、丁寧に作って、小さく保ちます。

- 新品の Windows に、テスト対象のアプリを入れます。初回起動のテストでない限り、一度も起動しないままにします。
- Windows MCP サーバーは、ログイン時に起動するように設定します。私の VM では `windows-mcp install` で設定しました。これで `windows-mcp-server` というスケジュールタスクができます。
- 使い捨てのローカルユーザーを自動サインインにします。そうしないと、コールドブートの後にログオン時のタスクが動きません。
- Windows Update を一時停止して、テストの途中で更新が始まらないようにします。
- 個人のアカウントも、ブラウザーのサインインも、シークレットも入れません。

そのあとスナップショットかエクスポートを取り、日付を付けて名前を付けます。アプリやサーバーのバージョンが変わったら、古いイメージにパッチを当てずに、新しいイメージを作ります。

## VM で動かすものとホストで動かすもの

Windows のデスクトップを見る必要があるものだけを VM に入れます。

| VM 内 | ホスト側 |
|---|---|
| テスト対象のアプリ | エージェントとモデルの認証情報 |
| MCP サーバー | テストのプロンプトと期待する結果 |
| アプリが開くテスト用の入力ファイル | レポート、スクリーンショット、ログ |
| それ以外は入れない | ハイパーバイザーの操作(起動、停止、復元) |

サーバーは VM 内で PowerShell を実行したり、レジストリを編集したりすることもできます。Windows-MCP には `PowerShell`、`FileSystem`、`Registry` といったツールがあります。UI テストではほとんど要りません。上流のドキュメントには、ツールを無効にする `--exclude-tools` があります。このフラグは私が実行していないので、頼る前に試してください。ツールが少ないほど、エージェントが脇道にそれる余地も減ります。

## エージェントが実行できるテストケースを書く

よいエージェントテストは、ゴールではなく、チェック付きの手順書です。曖昧なゴールだと、実行のたびに動きが変わります。

- 番号付きの手順にします。「ファイルを保存する」より「Save をクリックする」のほうがうまくいきます。
- 各手順に期待する結果を、画面で確認できる言葉で書きます。タイトルバーの文字、メッセージ、ファイル名などです。
- 重要な手順ごとと、最後の状態でスクリーンショットを撮らせます。
- やってはいけないことも伝えます。PowerShell を使わない、ソフトをインストールしない、アプリの外をクリックしない、などです。
- 結果は構造化して返させます。手順、期待、実際、PASS か FAIL の表です。
- 最初の失敗で止めて、エラーの文面を報告させます。

証拠になるのはスクリーンショットです。スクリーンショットのない PASS は、ただの主張にすぎません。成功メッセージのスクリーンショットが付いた PASS なら、人が 5 秒で確認できます。

## 実行ループ

ループはどのハイパーバイザーでも同じです。変わるのはハイパーバイザー向けの 3 行だけです。

```bash
# 1. restore golden image and boot (hypervisor-specific)
restore_golden && start_vm

# 2. wait for the server, with a timeout
IP=<vm-ip>
for i in $(seq 1 60); do
  [ "$(curl -s -o /dev/null -w '%{http_code}' http://$IP:8000/mcp)" = "400" ] && break
  sleep 5
done

# 3. run the agent against the MCP server, save the report
run_agent_test tests/save-file.md > reports/save-file.md

# 4. stop (hypervisor-specific)
stop_vm
```

`400` のチェックが、準備完了の判定です。私のサーバーは、正常なときの単純な GET に対してこれを返しました。お使いのバージョンの応答が違うなら、そのビルドが返す値に合わせてください。ハイパーバイザー向けの行は、自分で埋めてください。Parallels、VMware Fusion、Hyper-V はどれもスナップショット用のコマンドラインツールやコマンドレットを備えていますが、私は動かしていないので、正確なコマンドは各ドキュメントを読んでください。UTM では、ドキュメントに `utmctl snapshot restore` が載っています。詳しくは [UTM の記事](/blogs/utm-mcp-server-windows-test-automation)にあります。

## 限界と不安定さ

GUI を操作するエージェントは、単体テストより遅く、確実さも劣ります。その分を見込んでおきましょう。

- 画面を読み違えたり、違う場所をクリックしたりします。大事なチェックは、失敗を信じる前に 2 回実行してください。
- モーダルダイアログ、トースト、更新の通知で実行が狂うことがあります。ゴールデンイメージで、抑えられるものは抑えておきます。
- 画面の解像度やスケーリングで、エージェントに見えるものが変わります。VM のディスプレイは固定してください。
- タイミングはぶれます。固定のスリープではなく、状態を待つ指示にします(「Save ダイアログが出るまで待つ」など)。Windows-MCP には `Wait` と `WaitFor` のツールがあります。
- 探すよう言われていないバグは見つけません。探索的な QA の代わりにはなりません。
- スクリーンショットが増えるほど、コストと時間がかさみます。1 ケースは短くしましょう。

どのアプリでどれくらい不安定になるのか、私は測っていません。数字をでっち上げるつもりもありません。自分のアプリで測ってください。同じケースを 10 回動かして、失敗を数えるだけです。

## トラブルシューティング

| 症状 | 原因 | 対処 |
|---|---|---|
| 準備確認のループが `400` を一向に返さない | VM がまだ起動中、サーバーのタスクが未起動、またはポートがブロックされている | タスク `windows-mcp-server`、ファイアウォールのルール、自動サインインを確認する。 |
| `pyyaml` のビルド時に `Microsoft Visual C++ 14.0 or greater is required` と出る | ARM64 の Windows にビルド済みパッケージがない | `uvx --python 3.12 --no-build-package cryptography ...` を使う。 |
| 同じテストが通ったり落ちたりする | UI のタイミングのぶれ、またはポップアップ | 状態を待つ手順にして、1 回再実行し、イメージを直す。 |
| エージェントが触ってはいけないファイルを編集する | ツールの範囲が広すぎる | `PowerShell` と `Registry` を除外し、ゴールデンイメージを復元する。 |
| 実行後にアプリがおかしな状態で残る | 復元を省略した | 復元は必ず実行の前に行う。実行の後だけでは足りない。 |

## セキュリティ

MCP のポートは、VM 全体のリモコンです。私は `--allow-insecure-remote` を付けてサーバーを起動しました。これは認証なしという意味なので、守っているのはネットワークの分離だけです。CI やクラウドの構成では、このポートをインターネットに公開しないでください。VM はエージェントのホストだけが届く閉じたネットワークに置き、使い捨てのユーザーを使い、実行のたびにゴールデンイメージを復元して、シークレットは入れないでください。上流のドキュメントには `--auth-key`、IP の許可リスト、TLS のオプションがありますが、私は動かしていません。共有環境で使うなら、Windows-MCP の README を読み、信頼する前に試してください。サーバーを止めるには、スケジュールタスクを停止するか、`windows-mcp uninstall` を実行します。

## エージェントでテストする

これを `tests/save-file.md` として保存し、アプリ名を合わせて書き換えてください。復元したゴールデンイメージで使う前提で書いています。

```text
You are running test case SAVE-01 on a clean Windows VM, using only the windows-vm MCP tools.
Do not use PowerShell, FileSystem or Registry tools. Stop at the first failure.

1. Take a screenshot. Expected: desktop visible, no app windows open.
2. Launch Notepad. Expected: an empty untitled window.
3. Type "save-01". Expected: the text appears in the window.
4. Press Ctrl+S, type the file name "save-01.txt", press Enter. Expected: title bar shows save-01.txt.
5. Take a screenshot as evidence.

Finish with a table of step, expected, actual, PASS or FAIL, and the screenshot you took in step 5.
```

ケースが失敗したときの証拠は、録画にもできます。[Subclip](subclip:inline-failing-step-clip) は MCP サーバーをつなげる AI 動画エディターなので、録画した実行を失敗した手順だけに切り詰められます。

## よくある質問

### 仮想マシン MCP サーバーとは何ですか?

VM の中で動く MCP サーバーのことです。VM の外にいるエージェントが、ツールを通じてゲスト OS のデスクトップを操作できます。VM にはアプリが入り、エージェントはホストに残ります。

### どのハイパーバイザーがおすすめですか?

スクリプトから起動、停止、復元ができて、ゲストのポートに届くものです。私は Mac で UTM を使いました。Parallels、VMware Fusion、Hyper-V、クラウド VM も同じ設計で使えますが、この用途ではテストしていません。

### エージェントは VM の中で動かしますか?

いいえ。エージェントはホストに置いて、認証情報を VM に持ち込まないようにします。VM の MCP サーバーへは HTTP で接続します。

### CI でも動かせますか?

設計としては動かせます。イメージの復元、起動、待機、実行、レポートの流れです。ただ、私が実際に動かしたのは Mac での手作業だけです。CI ランナーには、操作できる VM と、そこへの閉じたネットワークが必要です。

### エージェントによる GUI テストはどれくらい信頼できますか?

スクリプトのテストよりは劣ります。失敗は確認が必要な結果として扱い、重要なケースは再実行して、証拠を残してください。数字は持っていないので、自分のアプリで測ってください。

## 次のステップ

まずは 1 つのハイパーバイザーで、この構成を一度作ってみてください。Windows のインストールは [Mac に Windows MCP サーバーを立てる方法](/blogs/windows-mcp-server-for-mac-utm-vm)に、UTM の詳細は [UTM の記事](/blogs/utm-mcp-server-windows-test-automation)にあります。アプリが他のプラットフォームでも配布されるなら、同じ設計を [Linux VM](/blogs/virtual-machine-mcp-server-linux-test-automation) や [macOS VM](/blogs/virtual-machine-mcp-server-macos-test-automation) にも使えます。
