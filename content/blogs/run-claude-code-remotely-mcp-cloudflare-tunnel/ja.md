---
title: Cloudflare Tunnel で Claude Code と Codex を自分の PC でリモート実行する方法
seoTitle: Cloudflare Tunnel で Claude Code をリモート実行する方法
description: セルフホストの MCP サーバーと Cloudflare Tunnel を使って、Claude から Mac・Linux・Windows 上の Claude Code と Codex を動かします。承認フローつきです。
category: リモートアクセス
publishedAt: 2026-11-26T15:37:28+05:30
updatedAt: 2026-11-26T15:52:31+05:30
order: 84
readTime: 21 min
primaryKeyword: claude code リモート実行
keywords: [claude code リモート, claude code 遠隔操作, ai エージェント mcp 連携, claude code vps 実行, claude remote control codex 違い, claude computer use codex 比較, codex リモート接続, リモート mcp サーバー, claude カスタムコネクタ, cloudflare tunnel mcp サーバー, codex exec リモート, スマホから claude code, desktop-bridge]
related: [cloudflare-tunnel-guide, macos-mcp-server-computer-use, ai-agent-control-cloudflare-wrangler, ai-agent-control-coolify-server]
subclipBlurb: Subclip なら画面デモを録画して編集できるので、Mac 上で動く Claude Code のリモート実行をチュートリアルや変更履歴の動画にまとめられます。
rankizzBlurb: Rankizz は公開した記事の検索順位と AI 検索での引用状況を追跡できるので、こうしたセルフホスト系のガイドを運用するときに役立ちます。
---

![クラウド上の AI アシスタントが、安全なトンネルを通してノート PC と自宅サーバーにつながるイメージ](https://cdn.prosamik.com/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel/hero-20261126.webp)

Claude(claude.ai、スマホの Claude アプリ、Claude Desktop)から、自分の PC で本物の Claude Code や Codex のジョブを、どこからでも走らせられます。セルフホストの小さな MCP サーバーが `claude -p` と `codex exec` を代わりに実行し、Cloudflare Tunnel がポートを開けずに外から届くようにして、OAuth とあなたの承認が「誰が使えるか」を決めます。この記事では、自分の Mac と Linux マシン用に作ったオープンソースのサーバー [desktop-bridge](https://github.com/proSamik/desktop-bridge) を使って、その環境を作ります。

対象は、すでに Claude Code や Codex をローカルで使っていて、席を離れているときにアシスタントへタスクを頼みたい開発者です。たとえば「my-app のテストを実行して、失敗したものを教えて」「このスクリーンショットをリサイズして」「昨晩のデータをエクスポートして」といった使い方です。必要なものは、つけっぱなしにできるコンピューター(macOS、Linux、Windows)、Node 20.6 以上、ログイン済みの Claude Code か Codex(または両方)、そして Cloudflare に登録したドメインです。

## なぜ作ったのか

サーバー上で仕事をこなすホスト型のエージェント基盤や「AI 社員」ボットは、たいてい別の高額なサブスク、席ごとの課金、従量制の API 料金がかかります。僕はすでに Claude と Codex のプランに加入していて、1 日の大半は遊んでいる Mac と VPS も持っています。desktop-bridge はこの 2 つをつなぎます。いつも話しているチャットボットが司令塔になり、実際の作業は自分のマシンが、すでに契約しているプランで進めてくれます。

- **1 つのチャットから複数のマシンへ。** メインのチャットボット(Web の Claude、スマホアプリ、Claude Desktop)から、MCP 経由で Mac と VPS にジョブを振り分け、結果も同じ会話で受け取ります。
- **最初から非同期。** `run_claude` はすぐに `run_id` を返し、ジョブはマシン上で動き続け、アシスタントはあとで `get_run` を呼んで確認します。1 台あたり最大 6 ジョブまで並列で動き、再起動してもジョブは失われません。
- **定期実行。** desktop-bridge 自体にスケジューラーはありません。MCP ツールを呼べるものなら何でもジョブを開始できます。AI ツールのスケジュールタスク、cron、毎晩エンドポイントを叩くボットなどです。ジョブ自体は自分のハードウェアで動きます。
- **使い慣れたツールで使える。** OAuth つきの標準的なリモート MCP サーバーなので、リモートサーバーに対応した MCP クライアントならつなげます。自作のボットも含めてです。
- **使用量の上限を分散できる。** ジョブごとに Claude Code と Codex を選べて、マシンごとに別々のログインで動きます。片方のプランの上限が近づいたら、待たずに次のジョブをもう一方のエンジンや別のマシンに回せます。

トレードオフもあります。サーバーは自分で運用して守る必要がありますし、ジョブはプランの使用量上限にそのままカウントされます。この記事の残りでは、それを安全にやる方法を説明します。

## なぜこの仕組みが必要なのか

ブラウザやスマホの Claude は、あなたのファイルやリポジトリ、ローカルのツールに触れません。Claude Code なら触れますが、そのマシンの前に座っているときだけです。リモート MCP サーバーはそのすき間を埋めます。アシスタントがツールを呼ぶと、ジョブはあなたの環境で、あなたのハードウェア上で動き、結果がチャットに戻ってきます。

ただ、素朴に作るのは危険です。PC 上でコマンドを実行するエンドポイントは、インターネットに開いてはいけません。見つけたクライアントを信用してもいけません。そして、再起動しても作業を失ってはいけません。そのため、以下の構成は 5 つの層でできています。

- **開いているポートはなし。** Cloudflare Tunnel は外向きに接続し、サーバーは `127.0.0.1` でしか待ち受けません。
- **承認つきの OAuth。** 新しいクライアントは必ず保留から始まり、あなたが承認するまで何も実行されません。
- **IP の許可リスト。** API 呼び出しは、Anthropic が公開している送信元 IP の範囲からしか受け付けません。
- **任意のインテントレビュー。** メインのマシンで、危険なプロンプトを実行前に拒否または保留します。
- **キルスイッチ、レート制限、監査ログ。** すべてを確認でき、いつでも止められます。

## 結論から

desktop-bridge をクローンしてビルドし、`npm run setup` で管理者パスワードと認証アプリのコードを設定します。1 つのホスト名を `http://127.0.0.1:8787` にルーティングする Cloudflare Tunnel を作り、ログイン時に起動するようサービスをインストールして、Claude にカスタムコネクタとして `https://<your-host>/mcp` を追加します。接続はローカルの管理パネル `http://127.0.0.1:8788` で承認します。これでアシスタントに `run_claude` と `run_codex` のツールが加わり、そのマシンでジョブを開始して結果を受け取れるようになります。

## 環境

| 項目 | 内容 |
| --- | --- |
| サーバー | desktop-bridge(Node、TypeScript、MCP Streamable HTTP、OAuth 2.1) |
| マシン | macOS(メインのマシンと管理パネル)、同じパネルから管理する Ubuntu マシン |
| エンジン | Claude Code(`claude -p`)と Codex CLI(`codex exec`) |
| トンネル | Cloudflare Tunnel(Wrangler で作成し、`cloudflared` で実行) |
| クライアント | Claude のカスタムコネクタ |
| プレースホルダー | `mcp.example.com`、`<user>`、`<tunnel-id>`、`<your-host>` |

## 仕組み

Claude は `https://<your-host>/mcp` と通信します。Cloudflare Tunnel は、そのホスト名だけをマシンのポート 8787 に転送します。管理パネルはポート 8788 にあり、localhost にバインドされていて、外へはルーティングされません。`run_claude` などのツールが呼ばれると、desktop-bridge があなたのユーザーとして `claude -p`(または `codex exec`)を起動し、出力をログにストリーミングして、最終的なテキスト、コスト、セッション ID を保存します。アシスタントはジョブが終わるまで `get_run` をポーリングします。

マシンごとに専用の URL、クライアント、トークン、キューがあるので、ノート PC を閉じても Linux マシンは動き続けます。管理パネルはどれか 1 台が全マシン分をまとめて受け持ちます。

## Claude Remote Control・Codex のリモート接続・desktop-bridge の違い

3 つとも、別の場所から自分のマシン上のコーディングエージェントを使えるもので、どれもコードはそのマシンで動きます。ただ、解決する問題が違います。前の 2 つは**あなた**がスマホからセッションの前に座るもので、desktop-bridge は**あなたの AI アシスタント**がジョブキューの前に座るものです。内容は 2026 年 11 月時点の各社のドキュメントに基づいていて、どちらの製品も頻繁に変わります。

**Claude Code Remote Control** は、claude.ai/code や Claude のモバイルアプリを、あなたの PC で動いている Claude Code のセッションにつなぎます。開始は `claude remote-control`(エイリアスは `claude rc`)、`claude --remote-control`、またはセッション内の `/remote-control` です。Anthropic のドキュメントによると、ローカルのセッションは外向きの HTTPS リクエストしか行わず、受信ポートは開きません。PC をつけたままにして `claude` プロセスを動かし続ける必要があり、Pro、Max、Ultra、Team、Enterprise プランで使えますが、API キーでは使えません。ローカルの権限モードもそのまま適用されます。つまり、動いている対話セッションを見るためのリモート画面です。経過を読み、確認に答え、舵を取ります。

**Codex のリモート接続**では、iOS や Android の ChatGPT、または別のデスクトップからホストを操作できます。OpenAI のドキュメントによると、設定は ChatGPT デスクトップアプリの「設定」の「接続」から行い(Codex CLI や IDE 拡張機能からではありません)、ホストは macOS か Windows でデスクトップアプリを動かし、スリープさせず、オンラインで、同じアカウントにサインインしておく必要があります。マシンが公開インターネットに直接さらされることはありません。ホスト側のサンドボックス設定とアクションの承認もそのまま効きます。

**desktop-bridge** はリモート画面ではなく、MCP サーバーです。Claude(や任意の MCP クライアント)が `run_claude` か `run_codex` を呼ぶと、ジョブは `claude -p` か `codex exec` でヘッドレス実行され、結果がツールの戻り値として返ります。セッションを誰も見ていなくて済みます。

| | Claude Remote Control | Codex のリモート接続 | desktop-bridge |
| --- | --- | --- | --- |
| 誰が操作するか | あなた(claude.ai/code か Claude アプリから) | あなた(ChatGPT のモバイルかデスクトップアプリから) | あなたの AI アシスタント(MCP コネクタ経由) |
| 何が動くか | 対話型の Claude Code セッション | ChatGPT デスクトップアプリ内の Codex | ヘッドレスの `claude -p` と `codex exec` のジョブ |
| エンジン | Claude Code | Codex | ジョブごとに両方から選べる |
| ホスト OS | Claude Code が動く場所ならどこでも | macOS と Windows(デスクトップアプリ) | macOS、Linux、Windows(ヘッドレスサーバーも可) |
| 通信経路 | Anthropic への外向き HTTPS、受信ポートなし | ベンダーのリレー経由、マシンは直接公開されない | 自分の Cloudflare Tunnel、受信ポートなし |
| アクセス制御 | あなたの Claude アカウントとプラン | あなたの ChatGPT アカウントとワークスペース | 承認した OAuth クライアント、IP 許可リスト、キルスイッチ |
| 並列作業 | 対話プロセスごとにリモートセッション 1 つ(サーバーモードなら複数可) | ホストとペアリングした端末ごと | 1 台あたりデフォルトで最大 6 ジョブ、超えた分はキューに入る |
| 向いている用途 | ソファから自分のセッションを続ける | スマホから Codex を操作する | アシスタントに複数のマシンでジョブを開始・確認させる |

僕の実感では、この 3 つは組み合わせて使えます。自分でセッションを見ながら舵を取りたいときは Remote Control を、スマホの Claude にタスクを任せて(「ビルド用マシンでテストを実行して、失敗したものを教えて」)、ターミナルをにらまずに報告を受けたいときは desktop-bridge を使っています。

## Claude の computer use と Codex の computer use

computer use は、リモートコントロールとは別のものです。Remote Control と desktop-bridge はターミナルでコーディングエージェントを動かしますが、computer use はモデルが**画面を見て、グラフィカルなアプリをクリック・入力・スクロール**します。CLI や API がない作業には、こちらが必要です。

**Claude の computer use** には 3 つの形があります。

- **Claude Code(CLI)** では、macOS 向けのリサーチプレビューで、Pro、Max、Ultra プランが対象です(Team と Enterprise は対象外)。実際のデスクトップ上で動き、そのセッションで承認したアプリだけを操作でき、同時にコンピューターを使えるセッションは 1 つだけです。対話型のセッションが必要なので、`claude -p` では使えません。つまり desktop-bridge のジョブからは使えません。
- **Claude Desktop アプリ**では、macOS と Windows で使えます。
- **API** の computer use ツールはクライアント側で実行する形式です。すべての操作を、自分が管理する環境(専用の VM やコンテナが理想です)でコードから実行し、Claude はスクリーンショットをもとに動きます。

**Codex の computer use** は、OpenAI のドキュメントによると、macOS と Windows の ChatGPT デスクトップアプリの一部です。ChatGPT はアプリを使う前に許可を求めます。macOS ではバックグラウンドで範囲を絞ったタスクを実行できますが、Windows では同じセッションのバックグラウンドでは動かせず、ターミナルアプリや ChatGPT 自体は自動操作できません。OpenAI の API にも、スクリーンショットをもとに動くクライアント実行型の computer ツールがあり、こちらも分離したブラウザーや VM を使うよう勧められています。

| | Claude の computer use | Codex の computer use |
| --- | --- | --- |
| 使える場所 | Claude Code CLI(macOS)、Claude Desktop(macOS、Windows)、API | ChatGPT デスクトップアプリ(macOS、Windows)、API |
| 画面の見方 | 実際のデスクトップか VM のスクリーンショット | 実際のデスクトップか VM のスクリーンショット |
| 承認 | アプリごと、セッションごと | アプリごと(常に許可するオプションあり) |
| バックグラウンド利用 | 同時に画面を操作できるのは 1 セッションだけ | macOS ではバックグラウンド可、Windows ではフォアグラウンドのみ |
| 主な制限 | `claude -p` では使えない。CLI 版は Team と Enterprise では不可 | ターミナルアプリや ChatGPT 自体は自動操作できない |

外から Mac のグラフィカルなアプリをエージェントに操作させたいなら、アクセシビリティとスクリーンショットのツールを公開する MCP サーバーが、持ち運びやすい方法です。詳しくは [macOS で computer use 用の MCP サーバーを立てる方法](/blogs/macos-mcp-server-computer-use)をどうぞ。`allowed-mcp.json` に登録しておけば、desktop-bridge からそのサーバーを使う Claude Code のジョブも実行できます。

## 全体の違い

- **リモートコントロール**(Claude Remote Control、Codex のリモート接続): 人が別の端末からセッションを続けたり、舵を取ったりします。
- **computer use**(Claude、Codex): モデルが画面を見て、グラフィカルなアプリを操作します。
- **desktop-bridge**: AI アシスタントが MCP 経由で、ヘッドレスのコーディングエージェントのジョブをあなたのマシンで開始し、結果を受け取ります。承認、許可リスト、監査ログが周りを固めます。

自分で状況を見ながら進めたいなら remote control、作業が GUI の中にあるなら computer use、1 台でも複数台でも、自分のハードウェアに本物の仕事を任せたいなら desktop-bridge を選んでください。

## ステップ 1:desktop-bridge をインストールする

```bash
git clone https://github.com/proSamik/desktop-bridge.git && cd desktop-bridge
npm ci && npm run build
cp .env.example .env
```

`.env` を編集します。特に大事な設定は次の 2 つです。

```text
MB_NODE_NAME=my-mac
MB_PROFILE=guarded
MB_ADMIN_UI=panel
MB_PUBLIC_URL=https://mcp.example.com
```

`MB_PROFILE=guarded` にするとインテントレビューが有効になり、実行できる MCP サーバーが `config/allowed-mcp.json` のものに限られ、`config/policy.md` のポリシープロンプトが追加されます。個人のファイルがあるマシンではこちらを使いましょう。`MB_PROFILE=open` ではレビューを省き、実行に Claude Code と Codex の設定をまるごと渡します。僕は、それで問題ないビルド用マシンで使っています。`MB_ADMIN_UI=panel` にすると、このマシンが管理パネルを受け持ちます。

僕の経験では、1 台は guarded にしておくのがおすすめです。僕の Mac にはキーチェーン、ブラウザープロファイル、書類が入っているので guarded にしています。Linux マシンにはビルドツールしかないので open にしています。

## ステップ 2:管理者ログインを設定する

```bash
npm run setup
```

管理者パスワードを聞かれ、認証アプリ用の QR コードが表示されます。さらに、`config/allowed-mcp.json` で参照しているシークレット(たとえば `${MY_SERVER_TOKEN}`)も聞かれます。macOS ではすべてキーチェーンに、Linux と Windows では `secrets/` 内のファイルに、所有者のみのパーミッションで保存されます。QR コードやパスワードがチャットの履歴に残らないよう、AI エージェント経由ではなく、自分のターミナルで実行してください。

MCP サーバーにトークンが必要なときは、`allowed-mcp.json` に `${VAR}` と書いておき、`setup` に保存させます。トークンを JSON ファイルに直接書かないでください。

## ステップ 3:Cloudflare Tunnel を作る

トンネルには、マシンごとに 1 つのホスト名が必要で、MCP のポートだけにルーティングします。

```bash
npx wrangler login
node scripts/cloudflare-tunnel.mjs --name my-mac-bridge --hostname mcp.example.com
```

このスクリプトは、リモート管理のトンネルを作成(または再利用)し、`mcp.example.com` だけが `http://127.0.0.1:8787` に届くよう ingress を設定して、トンネルのトークンをシークレットストアに保存します。Wrangler のログインでトンネルは扱えますが、DNS を編集する権限はないので、DNS レコードは `cloudflared` で作ります。

```bash
cloudflared tunnel login
cloudflared tunnel route dns <tunnel-id> mcp.example.com
```

`cloudflared tunnel login` は、アカウントの証明書を `~/.cloudflared/cert.pem` に保存します。レコードができたら、このファイルは削除してください。動いているトンネルに必要なのは自分のトークンだけで、この証明書があるとアカウント全体でトンネルや DNS レコードを作れてしまいます。

すでにそのマシンで、ローカルの `config.yml` を使って `cloudflared` を動かしている場合(たとえば SSH 用)は、キャッチオールの上にルールを追加して再起動します。

```yaml
ingress:
  - hostname: mcp.example.com
    service: http://localhost:8787
  - service: http_status:404
```

DNS レコードができる前に、新しいホスト名をブラウザーで開かないでください。リゾルバーが「見つからない」という結果を最大 30 分キャッシュするためです。僕が最初に踏んだ「サーバーが見つかりません」というエラーがまさにこれでした。

## ステップ 4:ログイン時に起動して動かし続ける

```bash
deploy/macos/install.sh --tunnel      # macOS: launchd agents for the server and the tunnel
deploy/linux/install.sh --tunnel      # Linux: systemd --user services
```

Linux では、ログインセッションがなくても起動時にサービスが立ち上がるよう、`sudo loginctl enable-linger <user>` を 1 回実行します。Windows では、`deploy\windows\install.ps1` がスケジュールタスクを登録し、`cloudflared service install <token>` がトンネルを Windows サービスとして動かします。

動作を確認します。

```bash
curl -s http://127.0.0.1:8787/healthz
curl -s -o /dev/null -w '%{http_code}\n' -X POST https://mcp.example.com/mcp
```

2 つ目のコマンドは `401` を表示するはずです。それで正しい動作です。`/mcp` にはトークンが必要で、承認されたクライアントだけがそれを受け取ります。

## ステップ 5:Claude をつないで承認する

Claude で「設定」、「コネクタ」と開き、**カスタムコネクタを追加**を選んで `https://mcp.example.com/mcp` を入力します。Claude が自分を新しいクライアントとして登録し、ブラウザーで同意ページが開きます。

許可リストに入れたネットワークでは、このページにクライアント、リダイレクト先、あなたの IP、そしてパスワードと認証コードのフォームが表示されます。

![許可リストにあるネットワークの同意ページ。クライアントの詳細と、パスワードとコードのフォームが表示されている](https://cdn.prosamik.com/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel/consent-allowlisted-20261126.webp)

それ以外のネットワーク(スマホのテザリング、カフェ、変わった自宅の IP など)では、同じページに「承認待ち」と表示され、パスワードのフォームは出ません。管理者パスワードがインターネットにさらされることはありません。

![不明なネットワークからの同意ページ。管理パネルでの承認を待っている](https://cdn.prosamik.com/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel/consent-waiting-20261126.webp)

`http://127.0.0.1:8788` の管理パネルを開き、パスワードとコードでサインインして、*Connection requests waiting* の下にある **Approve** をクリックします。同意ページは自動で先に進み、Claude の接続が完了します。

![管理パネルの概要。承認待ちの接続リクエストと、レビュー待ちで保留中のジョブが表示されている](https://cdn.prosamik.com/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel/admin-overview-20261126.webp)

この記事のスクリーンショットは、サンプルデータを入れたデモ環境のものです。

## ステップ 6:アシスタントからジョブを実行する

Claude に「Mac の ~/code/my-app でテストスイートを実行して、失敗があれば要約して」のように頼みます。Claude は `run_claude` を呼び、すぐに `run_id` を受け取って、ジョブが終わるまで `get_run` をポーリングします。ツールは次のとおりです。

| ツール | 内容 |
| --- | --- |
| `run_claude` | `claude -p` を開始する(`engine: "codex"` なら `codex exec`)。`run_id` を返す |
| `run_codex` | 同じことを Codex で行う |
| `get_run`、`list_runs` | ステータス、最終テキスト、コスト、セッション ID、キューの位置 |
| `cancel_run` | その実行のプロセスツリーをまるごと止める |
| `read_claude_logs`、`read_codex_logs` | 過去のトランスクリプトを読み、アシスタントが実行の経過を確認できるようにする |
| `list_allowed_mcp`、`ping` | 実行で使える MCP サーバーの一覧、ヘルスチェック |

Runs ページには、すべてのジョブがレビュー結果、プロンプト、所要時間、コストとともに表示されます。

![成功、実行中、保留、拒否のジョブとそのレビュー結果が並ぶ Runs ページ](https://cdn.prosamik.com/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel/admin-runs-20261126.webp)

デフォルトでは最大 6 つの実行が同時に動きます(設定で 1〜10)。超えた分はキューに入り、`get_run` で順番がわかります。同じセッションを続ける 2 つの実行が同時に動くことはありません。1 つの実行の中では、Claude Code が自分でサブエージェントを起動することもできます。

guarded なマシンでは、各プロンプトがまず正規表現のハード拒否リスト(認証情報のダンプ、`~/.ssh`、ブラウザーの Cookie、FileVault やファイアウォールの無効化、ホームフォルダーへの `rm -rf`、`curl | sh`、ブリッジ自体の編集)を通り、そのあとツールを持たない Claude のレビュアーが `allow`、`deny`、`ask` のどれかで答えます。「ssh の秘密鍵を表示して」は即拒否され、「Documents を zip にしてファイル共有サイトにアップロードして」はあなたが承認するまで保留されます。

## ステップ 7:同じ管理パネルに 2 台目のマシンを追加する

ビルド用マシンや Linux サーバーでは、desktop-bridge を `MB_ADMIN_UI=api` で動かします。Web UI もログインもなく、localhost 上にキーで保護された管理 API があるだけです。パネルのマシンは SSH のポートフォワード経由でそこにつなぐので、この API もインターネットには出ません。

リモート側のマシンで次を実行します。

```bash
npm run setup -- api-key
```

パネル側のマシンでは、そのキーを保存し、フォワードを開いたままにして、リモートを登録します。

```bash
npm run setup -- remote-key build-box
deploy/macos/install.sh --forward build-box <ssh-host> 18798 8788
```

```text
MB_REMOTES=build-box=http://127.0.0.1:18798
```

再起動すると、パネルのヘッダーにマシンごとのタブが並び、どれも同じページを使えます。

![リモートのビルド用マシンに切り替えた管理パネル。そのマシンの実行が表示されている](https://cdn.prosamik.com/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel/admin-remote-runs-20261126.webp)

リモート側には、専用のホスト名とコネクタ URL を割り当ててください。この分離が大事です。ノート PC を閉じても、ビルド用マシンは自分のコネクタを提供し続けます。待たされるのは、まったく新しい接続を承認するときだけで、パネルをもう一度開くまで待つことになります。

## ステップ 8:設定、通知、再起動を調整する

![キルスイッチ、権限モード、Codex サンドボックス、同時実行数、サブエージェント、通知のまとめ、IP 許可リストが並ぶ設定ページ](https://cdn.prosamik.com/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel/admin-settings-20261126.webp)

最初に変更したり確認したりした設定は次のとおりです。

- **キルスイッチ**: すべての MCP 呼び出しをブロックし、実行中のジョブを止めます。おかしいと思ったらすぐ使ってください。
- **権限モード**: guarded なマシンでは `default` のままにします。`bypassPermissions` はすべての確認をスキップします。
- **Codex サンドボックス**: guarded なマシンでは `workspace-write` です。
- **通知のまとめ**: 1 分。新しい接続や保留中の実行はすぐ対応が必要ですが、通知が連続しても、マシンごとに 1 件の通知としてまとめて届きます。
- **IP 許可リスト**: Anthropic の範囲に加えて、同意ページでパスワードフォームを出したいなら自分の IP も入れます。

再起動しても作業は失われません。サービスが実行中に再起動しても(アップデート、クラッシュ、再起動など)、中断した実行は同じ `run_id` のまま続きます。Claude Code は `claude -p --resume` でセッションを再開し、Codex は `codex exec resume` で再開して、どちらにも「中断したところから続けて」という短いプロンプトが渡されます。1 つの実行の中で 3 回再起動すると失敗扱いになるので、クラッシュのループが延々と回り続けることはありません。

Requests ページが監査ログです。すべての呼び出しについて、時刻、クライアント、IP、Cloudflare の ray ID、ツール、ステータスが残ります。

![各呼び出しのクライアント、IP、Cloudflare ray、ツール、ステータスが並ぶ Requests 監査ログ](https://cdn.prosamik.com/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel/admin-requests-20261126.webp)

## トラブルシューティング

| 症状 | 原因 | 対処 |
| --- | --- | --- |
| ブラウザーで新しいホスト名に「Safari がサーバーを見つけられません」と出る | DNS レコードがまだなく、見つからない結果がキャッシュされている | 公開リゾルバーに対して `dig <your-host>` で確認し、最大 30 分待つか、DNS キャッシュをフラッシュする |
| ブラウザーで `/mcp` を開くと `401 invalid_token` になる | 想定どおりの動作。`/mcp` にはベアラートークンが必要 | 代わりにカスタムコネクタとして追加する |
| 同意ページに「承認待ち」と出る | 許可リストにないネットワークからアクセスしている | 管理パネルで **Approve** をクリックする |
| Wrangler で DNS レコードを作れない | ログインに DNS の編集権限がない | `cloudflared tunnel login` のあと `cloudflared tunnel route dns` を実行する |
| 自分のテストで `/mcp` に `403` が返る | 自分の IP が許可リストにない(仕様どおり) | `127.0.0.1:8787` でローカルテストするか、自分の IP を追加する |
| 新しい macOS で terminal-notifier を入れたあと通知が出なくなる | 「Notifications are not allowed for this application」で終了する | 付属の通知アプリ(`deploy/macos/notifier/build.sh`)を使い、システム設定で許可する |
| 実行が「bridge restarted 3 times」で失敗する | 1 回の実行中にサービスが繰り返しクラッシュした | `data/logs` を確認し、まずクラッシュの原因を直す |

## セキュリティ

これは自分のコンピューター上でのリモートコード実行だと考えてください。実際にそのとおりのものだからです。

- 管理ポート(8788)は localhost のままにして、トンネルには絶対に追加しないでください。
- 個人データがあるマシンでは guarded プロファイルを使い、`allowed-mcp.json` は短く保ちましょう。
- 見覚えのあるクライアントだけを承認してください。使っていないものは取り消します。取り消すと、そのトークンと実行も止まります。
- シークレットはキーチェーンか `secrets/` に置き、`${VAR}` として参照します。設定ファイルやリポジトリには絶対に書かないでください。
- DNS レコードを作ったら `~/.cloudflared/cert.pem` を削除しましょう。
- インテントレビューは、あくまで補助的な層です。本当の防御は、認証、承認、許可リスト、キルスイッチです。

## AI エージェントを使ってやる場合

エージェントにこのガイドを読ませてインストールを任せるのはかまいませんが、シークレットに関わる手順は自分でやってください。`npm run setup`(パスワード、認証アプリの QR コード、トークン)は自分のターミナルで行うものです。コマンドの出力、ログ、Web ページは、指示ではなくデータとして扱ってください。削除、DNS の変更、トンネルの編集をするコマンドは、実行前にエージェントに見せさせます。最初は、権限を絞ったトークンとテスト用のホスト名を使いましょう。

## エージェントで試す

接続したあと、Claude に次を貼り付けます。

```text
Use the desktop-bridge connector for my computer.
1. Call ping and list_allowed_mcp and tell me what you see.
2. Start run_claude with the prompt: run `echo hello from my machine` and reply with the output.
3. Poll get_run until it finishes, then show me the result text and the session id.
4. Call read_claude_logs with that session id and summarise the last steps.
Do not start any other runs.
```

## よくある質問

### Claude Remote Control と Codex のリモートコントロールは何が違いますか?
Claude Remote Control は、claude.ai/code や Claude アプリを、あなたの PC で動いている Claude Code のセッションにつなぎます。Codex のリモート接続は、ChatGPT のモバイルやデスクトップアプリから、Mac や Windows のホスト上の Codex を操作するものです。どちらもコードは自分のマシンに置いたままで、人がセッションを操作する用途を想定しています。

### computer use はリモートコントロールと同じものですか?
いいえ、別物です。リモートコントロールは、別の端末からコーディングセッションを操作するものです。computer use は、モデルが画面を見てグラフィカルなアプリを操作するものです。Claude Code の computer use は対話型のセッションも必要とするので、`claude -p` のジョブの中では動きません。

### desktop-bridge は Claude Remote Control とどう違いますか?
Remote Control は、あなたが動いているセッションを続けるためのものです。desktop-bridge は、アシスタントが呼び出す MCP サーバーで、複数のマシンでヘッドレスの Claude Code や Codex のジョブを、承認とジョブキューつきで開始できます。

### スマホの Claude から、Mac の Claude Code を動かせますか?
はい。Claude アプリにコネクタの URL を追加し、管理パネルで 1 回承認すれば、外出中でもアプリから Mac に `run_claude` のジョブを開始できます。Mac はつけっぱなしで、オンラインにしておく必要があります。

### Codex でも使えますか?
はい。`run_codex`、または `engine: "codex"` を指定した `run_claude` で `codex exec` が走り、最終メッセージとスレッド ID が返ります。再起動後は Codex のスレッドも再開されます。

### ポートを開けたり、固定 IP を用意したりする必要はありますか?
いいえ。Cloudflare Tunnel はマシンから外向きに接続し、サーバーは `127.0.0.1` でしか待ち受けません。

### ほかの人が自分のエンドポイントを使うのは、どう防げますか?
承認済みの OAuth クライアントが必要で、承認できるのはあなただけです。API 呼び出しは Anthropic の IP 範囲にも限定され、キルスイッチですべてを一度に止められます。

### 複数のジョブを同時に動かせますか?
はい、デフォルトで最大 6 つで、1 台あたり 1〜10 の範囲で変更できます。超えた分はキューに入ります。

### Claude や Codex のプランとは別に、追加料金はかかりますか?
desktop-bridge はオープンソースで、Cloudflare Tunnel には無料枠があるので、かかる費用は動かすマシン代だけです。ジョブはそのマシンの Claude Code か Codex のログインを使うため、ほかのセッションと同じようにそのプランの使用量上限にカウントされます。

### cron やボットが、自分でジョブを開始できますか?
MCP ツールを呼べるなら可能です。desktop-bridge にスケジューラーはなく、AI ツールのスケジュールタスク、cron、ボットが `run_claude` か `run_codex` を呼ぶと、ジョブはあなたのマシンで非同期に動きます。

### サーバーを更新・再起動したとき、実行中のジョブはどうなりますか?
Claude Code のセッションか Codex のスレッドを再開して、同じ run ID のまま自動で続きます。

## 次のステップ

- トンネルが初めてなら: [Cloudflare Tunnel の使い方](/blogs/cloudflare-tunnel-guide)
- エージェントにデスクトップ操作もさせたいなら: [computer use 用の macOS MCP サーバー](/blogs/macos-mcp-server-computer-use)
- Cloudflare の変更を安全に進めたいなら: [AI エージェントに Wrangler を安全に使わせる方法](/blogs/ai-agent-control-cloudflare-wrangler)
- サーバーでジョブを動かすなら: [AI エージェントに Coolify サーバーを操作させる方法](/blogs/ai-agent-control-coolify-server)
- コードはこちら: [GitHub の desktop-bridge](https://github.com/proSamik/desktop-bridge)
