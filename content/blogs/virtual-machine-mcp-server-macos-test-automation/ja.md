---
title: 仮想マシン MCP サーバーで macOS のテストを自動化する方法
seoTitle: 仮想マシン MCP サーバーで macOS テストを自動化する方法
description: macOS ゲスト向けに UTM、Tart、Parallels、VMware Fusion、Lume を比較し、MCP サーバーを使うエージェント用に、再現できるゴールデンイメージとテストの流れを作ります。
category: VM テスト自動化
publishedAt: 2026-11-18T01:32:13+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 8
readTime: 12 min
primaryKeyword: 仮想マシン mcp サーバー
keywords: [tart macos vm, macos vm ゴールデンイメージ, lume macos vm, parallels macos vm mcp, macos ci 仮想マシン, ai エージェント テスト自動化 macos]
related: [utm-mcp-server-macos-test-automation, macos-mcp-server-computer-use, virtual-machine-mcp-server-windows-test-automation, virtual-machine-mcp-server-linux-test-automation]
subclipBlurb: Subclip は MCP サーバーをつなげられる AI 動画エディターで macOS アプリもあります。テストが失敗したとき、録画したエージェントの実行を証拠クリップに切り出すのに便利です。
rankizzBlurb: Rankizz は、この記事のようなガイドのキーワード順位と AI 検索での引用を追跡できます。Web アプリ、REST API、MCP サーバーがそろっています。
---

この記事では、AI エージェント向けに再現できる macOS のテスト環境を作る手順を紹介します。ハイパーバイザーを選び、macOS MCP サーバーを入れたゴールデンイメージを用意し、実行ごとに新しい VM をクローンして、証拠を集めるところまでです。1 台の VM を人が操作する [UTM のハンズオン](/blogs/utm-mcp-server-macos-test-automation)に対して、こちらは CI を意識した続編です。

この構成はまだ自分では動かしていません。コマンドと製品の情報は上流のドキュメントが出典で、2026-11-17 に確認しました。情報源に記載がなかったり食い違っていたりする箇所は、その旨を書いています。

![図:ゴールデン VM には macOS、使い捨てユーザー、リモートログイン、macos-mcp が入り、アクセシビリティと画面収録の許可も一度だけ済ませてあります。毎回の実行では tart clone でコピーし、tart run で起動、tart ip で IP を取り、ポート 8000 への SSH トンネルを開いて macos-vm サーバー経由でエージェントのテストを回し、tart stop と tart delete でクローンを消します。ゴールデン VM には手を付けません。](https://cdn.prosamik.com/blogs/virtual-machine-mcp-server-macos-test-automation/macos-vm-golden-clone-loop-diagram-20261214.webp)

## 先に結論

1. Apple Silicon の macOS ゲストに対応したハイパーバイザーを選びます。スクリプトで扱いやすいのは Tart、GUI で手軽なのは UTM です。
2. ゴールデン VM を 1 つ作ります。macOS、使い捨てのユーザー、SSH、macOS MCP サーバーを入れておきます。
3. ゲストの GUI で「アクセシビリティ」と「画面収録」の許可を一度だけ与えてから、その VM をゴールデンイメージとして保存します。
4. 実行のたびにゴールデンイメージをクローンして起動し、IP を調べて、SSH トンネル経由でエージェントをつなぎます。
5. 範囲を絞ったテスト用プロンプトを実行し、スクリーンショットを証拠として保存したら、クローンを削除します。

## macOS ゲスト共通の制約を知っておく

どのハイパーバイザーを選んでも、次の制約は変わりません。ツールではなく Apple の仕様だからです。

- **ホストは Apple Silicon。** UTM のドキュメントには、macOS ゲストには Apple Silicon のホストが必要と書かれています。Tart も要件に Apple Silicon(macOS 13 以降)を挙げています。
- **1 台の Mac で同時に動かせる macOS VM は 2 つまで。** Apple DTS のエンジニアが開発者フォーラムで、Virtualization フレームワークには 2 つというハードな上限があり、3 つ目のゲストは起動に失敗すると述べています。つまり 1 台のマシンで並列にできるエージェントの実行は 2 つまでです。規模を広げるときは、最新のライセンスを確認してください。
- **ライセンスの用途。** macOS のライセンスでは、ソフトウェア開発、開発中のテスト、macOS Server、個人利用のための仮想コピーが認められています。最新の条文は自分では読んでいません。商用利用はグレーだという情報もあります。お使いの macOS バージョンの Apple ライセンスを確認してください。
- **権限は手動で付与します。** 詳しくはあとのゴールデンイメージの節で説明します。

## ハイパーバイザーを選ぶ

macOS ゲストで現実的な選択肢は 4 つで、ほかに避けたほうがいいものが 1 つあります。確認できたことをまとめました。

| ツール | Apple Silicon 上の macOS ゲスト | 自動化の手段 | 費用とライセンスのメモ |
|---|---|---|---|
| UTM | 対応(Apple Virtualization 経由。Apple Silicon ホストと macOS 12 以降が必要) | GUI が中心。macOS ゲストのスナップショットと使い捨てモードは macOS 27 以降が必要 | 未確認。UTM のサイトで確認してください |
| Tart (cirruslabs/tart) | 対応。レジストリの OCI イメージを使えます | `tart clone`、`tart run`、`tart ip`。インストールは `brew install openai/tools/tart` | ライセンスが変わっています。以前の Fair Source 条件には 100 コアの上限がありました。新しいライセンスの報告もありますが、確認できていません。リポジトリの LICENSE を読んでください |
| Parallels Desktop | 対応 | コマンドラインの `prlctl` は Pro または Business エディションが必要 | 有料サブスクリプション |
| VMware Fusion | 弱い。Broadcom のナレッジベースによると、新しい macOS をゲストとしてサポートする約束はしていません | macOS ゲストにはおすすめしません | 個人利用は無料と報じられていますが、未確認です |
| Lume (trycua/cua) | 対応。Apple の Virtualization.Framework ベース | macOS VM の作成、実行、SSH 接続ができる CLI | リポジトリの README によると、Lume は MIT |

使い方で選ぶなら、こうなります。

- **ローカルで、たまに使う、GUI がほしい:** UTM。
- **再現性があり、スクリプトで回す、CI に近い使い方:** Tart か Lume。
- **すでに Parallels を契約していて `prlctl` を使いたい:** Parallels Pro。
- **Fusion:** 別の種類のゲストが必要なときだけ。macOS ゲストは当てにしないでください。

## 構成を設計する

エージェントはホストに置きます。macOS MCP サーバーはゲストで動かし、2 つは SSH トンネルでつなぎます。

```text
Host Mac
├── agent (Claude Code / Cursor)
├── hypervisor (Tart / UTM / Lume)
└── ssh -L 8000:localhost:8000 admin@<guest-ip>
        │
        ▼
Guest macOS (fresh clone)
├── macos-mcp serve --host localhost --port 8000
└── app under test
```

サーバーはゲスト内で `localhost` にバインドしたままにします。入口はトンネルだけです。これは [Windows 向けの仮想マシン MCP サーバー](/blogs/virtual-machine-mcp-server-windows-test-automation)と同じ考え方です。ただし Windows ではサーバーが VM のアドレスで到達できたので、そこを絞る必要がありました。

## ゴールデンイメージを作る

ゴールデンイメージは、必要なものをすべて入れて権限も付与済みの macOS VM です。これがあれば、毎回同じ状態から実行を始められます。

Tart の場合、ドキュメントにある手順は次のとおりです。

```bash
brew install openai/tools/tart
tart clone ghcr.io/cirruslabs/macos-tahoe-base:latest golden
tart run golden
```

README の例のイメージは約 25 GB です。Tart のドキュメントによると、すべてのイメージが GUI と SSH のログインにユーザー `admin`、パスワード `admin` を使います。この認証情報は公開されているので、残して使うイメージでは必ず変更してください。

ゲストの中でリモートログインを有効にし(システム設定 > 一般 > 共有)、サーバーを入れます。

```bash
ssh admin@$(tart ip golden)
curl -LsSf https://astral.sh/uv/install.sh | sh
uvx macos-mcp serve
```

`tart ip` は、ゲストが起動して SSH を受け付けているときにそのアドレスを返します。`ssh admin@$(tart ip tahoe-base)` は Tart のクイックスタートにあるパターンです。

### 事前に付与できるものとできないもの

アクセシビリティと画面収録は、ゲストの GUI で一度だけ許可する必要があります。VM のウィンドウか画面共有で作業して、システム設定 > プライバシーとセキュリティを開き、MCP サーバーを起動するアプリに両方を許可してください。

確認できたのは次のとおりです。

- macOS はこれらの許可を TCC に保存し、アプリの署名と ID に紐づけています。
- MDM のプライバシープロファイル(PPPC)なら、アクセシビリティなど一部のサービスは事前承認できます。画面収録は、見つけた情報によると「標準ユーザーによる承認」しか許されておらず、黙って付与することはできません。
- どちらの権限も、コマンドラインで付与する公式な方法は見つかりませんでした。`tccutil` はリセットしかできません。
- スクリプトで TCC データベースを編集する方法は、カメラとマイクでは報告されていますが、画面収録では報告がありません。それに頼る構成はおすすめしません。

というわけで、現実的なのは、手動で一度許可してから VM を保存するやり方です。クローンはすべて許可を引き継ぎます。起動するアプリを変えた場合(別のターミナルや、署名し直したバイナリなど)は、許可が効かなくなることがあり、ゴールデンイメージを作り直す必要があります。

ヘッドレスでの注意点が Tart の FAQ にあります。macOS 15 以降は、ログインキーチェーンがロック解除されていないと VM が起動しません。回避策は 2 つで、GUI から(画面共有経由で)一度ログインするか、`security` コマンドでターミナルからキーチェーンを作成してロック解除することです。

## テストごとに 1 つクローンする

クローン、起動、トンネル、テスト、削除。スクリプトにするのはこの流れです。

```bash
tart clone golden run-001
tart run run-001 &
sleep 30
IP=$(tart ip run-001)
ssh -N -f -L 8000:localhost:8000 admin@$IP
```

そのあとゲストでサーバーを起動し、エージェントに登録します。

```bash
ssh admin@$IP 'uvx macos-mcp serve --transport streamable-http --host localhost --port 8000' &
claude mcp add --transport http macos-vm http://localhost:8000/mcp
```

私が取得したページには Tart のヘッドレス用フラグの説明がありませんでした。ディスプレイのないサーバーで実行する前に、`tart run --help` でグラフィックスのオプションを確認してください。固定の `sleep` は仮のものです。代わりに `tart ip` をポーリングしましょう。

実行が終わったら、次のようにします。

```bash
tart stop run-001
tart delete run-001
```

クローンが消え、ゴールデンイメージには手が入っていない状態になるはずです。私が読んだページには `stop` と `delete` の説明がなかったので、`tart --help` で確かめてください。

## エージェントが実行できるテストを設計する

いいエージェントテストは、短くて、範囲が絞られていて、合否の条件がはっきりしています。長くて自由度の高いテストは、不安定になりやすいのです。

- テスト 1 つにつき目的は 1 つ。「アプリを調べる」ではなく、「プロジェクトを作って成功バナーが出るのを確認する」のように書きます。
- プロンプトでサーバーを名指しします。エージェントがホストに触れないようにするためです。
- 合格のサインは、UI に出る言葉で書きます(「Project saved と書かれたバナー」など)。
- 最後だけでなく、各アサーションでスクリーンショットを撮らせます。
- パスワードや認証のダイアログが出たら止まるように伝えます。こうした MCP サーバーでは操作できません。

```text
Use only the macos-vm MCP server.
1. Take a screenshot and list windows.
2. Launch MyApp, create a project named "run-001", and save it.
3. Verify the text "Project saved" is visible. Screenshot it.
4. Report PASS or FAIL per step with what you saw.
If a system dialog blocks you, stop and say which one.
```

## 証拠を残す

スクリーンショットとエージェントのステップログがテストの成果物です。VM を削除する前に、VM の外へ保存しておきます。`scp` でファイルを取り出すか、エージェントが操作できるホストのディレクトリに書き出してください。

動画がほしいなら、ホスト側で VM のウィンドウを録画します。[Subclip](subclip:inline-test-recording) は MCP サーバーをつなげられる AI 動画エディターで macOS アプリもあるので、録画した実行から失敗したステップだけを切り出せます。

## 不安定さを減らす

エージェントテストが不安定になる原因は、モデルよりもタイミングと状態であることがほとんどです。

- 必ず新しいクローンから始めます。使い回しはしません。
- 固定の待ち時間ではなく、テキストを待ちます。操作の前に要素の存在を確認するようエージェントに伝えます。
- ゴールデンイメージの macOS バージョンとアプリのビルドを固定します。
- ディスプレイの解像度を固定します。座標ベースのクリックは解像度に左右されるからです。
- ゲストのスクリーンセーバーとスリープを無効にします。
- 失敗したら、リグレッションと判断する前に、新しいクローンでもう一度実行します。

## トラブルシューティング

| エラーや症状 | 原因 | 対処 |
|---|---|---|
| 3 つ目の macOS VM が起動しない | Virtualization フレームワークの 2 VM 上限 | クローンは同時に最大 2 つまでにする |
| `tart ip` が何も返さない | VM が未起動、またはリモートログインがオフ | 起動を待ち、ゲストでリモートログインを有効にする |
| SSH で `Permission denied` | ユーザーかパスワードが違う | Tart のイメージは `admin` / `admin`。自作のイメージでは鍵を使う |
| macOS 15 以降でヘッドレス起動できない | ログインキーチェーンがロック解除されていない | GUI から一度ログインするか、`security` でキーチェーンをロック解除する(Tart の FAQ) |
| クローンでスクリーンショットが真っ白、またはクリックが効かない | イメージを保存する前に権限を付与していない | ゲストの GUI で付与してから、ゴールデンイメージを保存し直す |
| サーバーを更新したら権限が消えた | 起動するアプリか署名が変わった | 権限を付与し直して、イメージを作り直す |
| サーバーから `permission_denied` | OS の権限が足りない | 権限を戻してサーバーを再起動する |
| Fusion のゲストが新しい macOS に対応しない | Broadcom は新しい macOS ゲストへの対応を約束していない | UTM、Tart、Parallels、Lume を使う |

## セキュリティ

クローンは使い捨てですが、ゴールデンイメージとホストはそうではありません。しっかり守りましょう。

- ゴールデンイメージには、Apple ID も本物のアカウントも秘密情報も入れないでください。
- 残して使うイメージでは、デフォルトの `admin` パスワードを変更します。
- ゲストでは MCP サーバーを `localhost` にバインドして、SSH トンネルを使います。ポートは公開しないでください。
- テストで必要にならない限り、ホストのフォルダーやクリップボードは共有しません。
- リモートログインは 1 ユーザーに絞って、鍵認証にします。
- 実行のたびにクローンを削除して、テストデータを残さないようにします。
- エージェントが使うサーバーの一覧は絞ります。プロンプトからホストに届かないようにするためです。

## よくある質問

### macOS のテスト自動化にはどのハイパーバイザーを使えばいいですか?
スクリプトで繰り返し実行したいなら Tart か Lume、GUI で進めたいなら UTM、すでに Pro エディションを使っているなら `prlctl` が使える Parallels です。VMware Fusion は macOS ゲストにはあまり向いていません。

### ゴールデンイメージにアクセシビリティと画面収録を事前に付与できますか?
ゲストの GUI で手動で一度付与してイメージを保存すれば、クローンが引き継ぎます。コマンドラインで付与する公式な方法は見つかりませんでした。また、MDM プロファイルでも画面収録を黙って付与することはできません。

### 1 台の Mac で並列に動かせる macOS VM はいくつですか?
2 つです。Apple DTS のエンジニアが開発者フォーラムで述べているとおり、Virtualization フレームワークは 3 つ目を受け付けません。

### macOS のバージョンごとにゴールデンイメージが必要ですか?
はい。テスト対象の macOS バージョンとアプリのビルドごとに 1 つ作り、それぞれで権限を付与し直してください。

### 同じ構成で Windows や Linux のアプリもテストできますか?
構成は同じで、ゲストごとに使う MCP サーバーが変わります。[Windows 版](/blogs/virtual-machine-mcp-server-windows-test-automation)と [Linux 版](/blogs/virtual-machine-mcp-server-linux-test-automation)を見てください。

## 次のステップ

まずは [UTM](/blogs/utm-mcp-server-macos-test-automation) で VM を 1 つ動かして、それをゴールデンイメージに格上げしましょう。サーバーそのものについては、[macOS MCP サーバーのセットアップ方法](/blogs/macos-mcp-server-computer-use)を見てください。自分の記事を公開したら、[Rankizz](rankizz:inline-guide-tracking) で検索順位と AI 検索での引用を追跡できます。
