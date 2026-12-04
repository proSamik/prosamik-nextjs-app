---
title: Coolify のスケジュールタスクをコンテナではなくホストで実行する方法
seoTitle: Coolify のスケジュールタスクをホストで実行する方法
description: Coolify のスケジュールタスクからホスト上のスクリプトを動かします。pid host の特権ヘルパーと nsenter を使えば、cron の実行ごとにステータスとログをダッシュボードで確認できます。
category: デプロイ
publishedAt: 2026-12-01T06:30:53+05:30
updatedAt: 2026-12-01T06:30:53+05:30
order: 142
readTime: 13 min
primaryKeyword: coolify スケジュールタスク ホスト
keywords: [coolify スケジュールタスク, coolify cron ホスト, nsenter docker ホスト, コンテナからホストのコマンドを実行, docker pid host privileged, coolify crontab 置き換え, coolify scheduled task api, runuser ログインシェル, flock cron]
related: [coolify-cron-jobs-nextjs-scheduled-tasks, ai-agent-control-coolify-server, basic-linux-vps-commands-self-hosting, nextjs-logs-in-coolify]
subclipBlurb: Subclip は画面のデモを録画して編集できるので、スケジュールタスクの実行結果とログをダッシュボードごと収めて、運用手順書に使えます。
rankizzBlurb: Rankizz は、セルフホスティングのガイドが Google で上位に出ているか、AI 検索に引用されているかを追跡できます。REST API と MCP サーバーもあるので、定期レポートのジョブにも組み込めます。
---

Coolify のスケジュールタスクは、コンテナの中でコマンドを実行します。ジョブがホスト側にある場合(ホームフォルダの Python 仮想環境、自分のユーザーで入れた CLI、`~/.config` にある認証情報など)、よくある解決策は crontab です。ただしそうするとダッシュボードが使えなくなります。実行履歴もステータスもなく、失敗しても通知は来ません。この記事では、ジョブはホストに置いたまま Coolify から実行し、各実行の出力と終了コードをパネルで確認できる方法を紹介します。

ポイントは小さなヘルパーサービスです。`pid: host` と `privileged: true` を付けた Ubuntu コンテナを、ただ sleep させておきます。各スケジュールタスクはそのコンテナの中で `nsenter -t 1 -a runuser -l <user> -c <script>` を実行します。これでホストの名前空間に入り、いつものユーザーとしてスクリプトを動かせます。私は 4 つのレポートジョブ(日次、週次、月次、利用状況レポート)を crontab からこの構成に移しました。以下の名前、パス、ID はすべてプレースホルダーです。

この構成では、ヘルパーコンテナがサーバーを丸ごと操作できます。コピーする前に、セキュリティの章を必ず読んでください。

![図:Coolify のスケジューラーが cron 式で起動し、ヘルパーコンテナ(ubuntu、sleep infinity、pid host、privileged)に docker exec で入る。ヘルパーは nsenter -t 1 -a でホストの名前空間に入り、runuser -l user で HOME と PATH が設定されたログインシェルになり、venv、CLI、認証情報があるホスト上のラッパースクリプトを実行する。スクリプトの出力と終了コードは Coolify の実行ログに戻り、ステータスは終了コードと一致する。](https://cdn.prosamik.com/blogs/coolify-scheduled-tasks-on-host-nsenter/nsenter-task-flow-20261201.svg)

## 先に結論

1. Coolify で Docker Compose サービスを作ります。コンテナは 1 つで、`ubuntu:24.04`、`pid: host`、`privileged: true`、`command: ["sleep", "infinity"]` にします。
2. ホストに短いラッパースクリプトを置きます。ジョブのフォルダに `cd` し、ロックを取り、ジョブを実行して、その終了コードを返す役目です。
3. そのサービスにスケジュールタスクを追加します。コンテナは `runner`、コマンドはホストに入って自分のユーザーでラッパーを実行するものにします。
4. タイムアウトを設定し、パネルから手動で 1 回実行してから、古い crontab の行を削除します。
5. ネットワーク呼び出しが不安定なら、ジョブの中にリトライを入れます。1 回のタイムアウトで実行全体が失敗しなくなります。

```bash
nsenter -t 1 -a runuser -l <user> -c "/home/<user>/jobs/coolify-run.sh /home/<user>/jobs/cron.log run_report.py --period daily"
```

## 通常の Coolify cron ジョブとの違い

[Next.js アプリの cron ジョブを Coolify で動かす方法](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks)では、スケジュールタスクはアプリ自身のコンテナの中で動き、保護されたルートを呼び出します。ジョブがアプリの一部で、必要なものがすべてイメージに入っているなら、そちらが正解です。

この記事が扱うのは別のケースです。ジョブは**アプリではありません**。すでにサーバー上で動いているスクリプト群で、専用の仮想環境、CLI、ログイン状態があり、それをイメージに詰め込みたくない場合です。

| | アプリコンテナのタスク | nsenter を使うホストのタスク |
|---|---|---|
| コマンドが動く場所 | アプリのコンテナの中 | ホスト上、通常のユーザーとして |
| 見えるもの | イメージ内のファイルと実行時の変数 | ホームフォルダ、インストール済みの CLI、ホストのファイル |
| 向いているジョブ | API ルートの呼び出し、アプリのキャッシュ削除 | Python のレポートスクリプト、フォルダへのバックアップ、自分でログイン済みの CLI ツール |
| 必要な権限 | アプリ以外は不要 | ホストのプロセス一覧を共有する特権コンテナ |
| リスク | 低い | 高い。ヘルパーは root ができることを何でもできる |
| Coolify でのステータスとログ | あり | あり |

ジョブをイメージに入れられるなら、そうしてください。このパターンは、ホストがジョブの本来の居場所である場合に使います。

## crontab をやめた理由

レポートスクリプトは、数週間ずっと自分のユーザーの crontab で動いていました。動いてはいたのですが、困ることがありました。

- **失敗に気づけません。** 03:20 に落ちた実行は、レポートが届かないことで初めてわかります。ssh でログインして、ログファイルを読む必要がありました。
- **履歴がありません。** 今週どの実行が成功したのか、ひと目でわかりません。
- **編集に ssh が要ります。** スケジュールを変えるだけで、サーバーに入って `crontab -e` を叩くことになります。

アプリと並べて、Coolify のダッシュボードで実行ステータスを見たり編集したりしたかったのです。ただ、ジョブ自体はホストが必要でした。Python の仮想環境、Codex CLI のログイン、ホームフォルダの認証情報があるからです。

## 検証した環境

| 項目 | 値 |
|---|---|
| サーバー | Coolify v4 が動く VPS、サーバーのタイムゾーンは UTC |
| ジョブ | ホームディレクトリのフォルダにある Python のレポートスクリプト 4 つ(それぞれ専用の仮想環境付き) |
| 以前の構成 | ユーザーの crontab(削除する前にファイルへ保存) |
| ヘルパーサービス | `ubuntu:24.04` コンテナ 1 つの Docker Compose サービス |
| タスクの作成方法 | Coolify の REST API(パネルからでも作れます) |
| タスクごとのタイムアウト | 3600 秒 |

## ステップ 1:ヘルパーサービスを作る

Coolify でプロジェクトを開き、新しいリソースを追加して **Docker Compose Empty** を選び、次を貼り付けます。

```yaml
# docker-compose.yml for the helper service
services:
  runner:
    image: ubuntu:24.04
    pid: host
    privileged: true
    command: ["sleep", "infinity"]
    restart: unless-stopped
```

各行の役割です。

- `pid: host` はホストのプロセス一覧を共有します。コンテナ内のプロセス 1 がホストの init プロセスになるので、`nsenter -t 1` が使えます。
- `privileged: true` は、`nsenter` がホストのマウント、ネットワークなどの名前空間に入るために必要な権限をコンテナに与えます。
- `sleep infinity` はコンテナを動かし続けて、Coolify が exec できる相手を用意します。CPU は使いません。
- サービス名の `runner` は、各タスクのコンテナ欄に入力する名前です。

デプロイしたら、コンテナが 1 つ動いているはずです。ホストに届くか確認します。

```bash
# on the server, find the container and test the jump
docker ps --format '{{.Names}}' | grep runner
docker exec <runner-container> nsenter -t 1 -a runuser -l <user> -c "id; which python3"
```

コンテナのものではなく、いつものユーザーの `id` とホストの `python3` のパスが表示されれば成功です。`nsenter` が見つからない場合は、イメージに `util-linux` が入っていません。`ubuntu:24.04` には入っています。

## ステップ 2:ホストにラッパースクリプトを書く

Coolify はタスクのコマンドの長さを制限していて(執筆時点で 255 文字)、しかもジョブごとに同じ挙動にしたいところです。小さなラッパーなら、どちらも解決できます。ジョブの隣に置きましょう。

```bash
#!/bin/bash
# /home/<user>/jobs/coolify-run.sh
# Usage: coolify-run.sh <logfile> <script.py> [args...]
# Output goes to Coolify's execution log and is appended to <logfile>; the exit code is the job's.
set -o pipefail
cd /home/<user>/jobs || exit 1
log=$1; shift
echo "=== $(date -u +%FT%TZ) $* (coolify)" >> "$log"
/usr/bin/flock -n ".lock-$(basename "$1" .py)" .venv/bin/python "$@" 2>&1 | tee -a "$log"
```

大事なポイントは 3 つです。

- **`set -o pipefail`** で、パイプラインが `tee` ではなくジョブの終了コードを返すようになります。これがないと、どの実行も成功に見えます。
- **`flock -n`** は、同じジョブの前回の実行がまだ動いていれば、今回の実行をスキップします。同じファイルに 2 つのレポート実行が同時に書き込むより、1 回スキップされるほうがましです。
- **`tee -a`** はローカルにもログファイルを残します。Coolify の実行履歴が消えても、ディスクに履歴が残ります。

実行権限を付けて、ヘルパー経由でテストします。ジョブが何も送信しないフラグを付けましょう。

```bash
chmod 755 /home/<user>/jobs/coolify-run.sh
docker exec <runner-container> nsenter -t 1 -a runuser -l <user> \
  -c "/home/<user>/jobs/coolify-run.sh /dev/null run_report.py --no-send"; echo "exit=$?"
```

ジョブのいつもの出力と `exit=0` が表示されるはずです。

### なぜ runuser -l なのか

`nsenter` だけだと、ホストの root シェルになります。`runuser -l <user>` は、自分のユーザーに切り替えて**ログイン**シェルを起動します。そのため `HOME`、`PATH`、プロファイルの内容が、ssh でログインしたときと同じになります。`~/.local/bin` に入れた CLI や `~/.config` を読むツールも、crontab のときと同じように動きます。`-l` がないと、`HOME` に頼るツールが失敗したり、root としてファイルを書いたりすると考えられます。

## ステップ 3:スケジュールタスクを追加する

ヘルパーサービスを開き、**Scheduled Tasks**、**Add** の順に進みます。ジョブごとに次を入力します。

| 項目 | 値 |
|---|---|
| Name | `daily-report` |
| Command | `nsenter -t 1 -a runuser -l <user> -c "/home/<user>/jobs/coolify-run.sh /home/<user>/jobs/cron.log run_report.py --period daily"` |
| Frequency | cron 式。例:`50 21 * * *` |
| Container | `runner` |
| Timeout | `3600` |

**時刻はサーバーのタイムゾーン**で、私の環境では UTC でした。私のレポートはインド時間(UTC+5:30)の 03:20 に出したいので、日次は UTC で `50 21 * * *` です。あとから見る人が計算しなくて済むように、現地時間をタスク名に書いておきましょう。

API でもタスクを作れます。私の環境でうまくいった形はこちらです。

```bash
curl -s -X POST "https://coolify.example.com/api/v1/services/<service-uuid>/scheduled-tasks" \
  -H "Authorization: Bearer <your-api-token>" -H "Content-Type: application/json" \
  -d '{"name":"daily-report (03:20 IST)","command":"<command from the table>","frequency":"50 21 * * *","container":"runner","timeout":3600,"enabled":true}'
```

タスクが独自の ID つきで返ってきます。同じ API には、今すぐ実行する `/execute` と、過去の実行を一覧する `/executions` もあります。

注意点が 1 つあります。AI エージェントに渡すトークンは、タスクの実行を許可されていないかもしれません。私のエージェントの Coolify トークンは、タスクの作成はできても、実行やサービスのデプロイはできませんでした。デプロイ権限がなかったからです。自分の API キーならできました。これは妥当な初期設定です。メールを送るジョブを、あなたの知らないところでエージェントが動かせなくなります。

## ステップ 4:実行を試して crontab を消す

各タスクをパネル(または `/execute`)から 1 回ずつ実行します。それからタスクの実行履歴を開くと、次の内容が見えるはずです。

- ジョブの出力。ターミナルで見るのと同じ行です。
- ステータス。終了コード `0` なら成功、それ以外は失敗です。
- 所要時間。

各タスクがきれいに 1 回通ったら、古い crontab の行を保存してから削除します。ジョブが二重に動かないようにするためです。

```bash
crontab -l > ~/crontab.before-coolify
crontab -e   # delete the moved lines
```

保存したファイルは残しておいてください。ロールバック用です。

## ステップ 5:1 分の不調で夜間ジョブ全体を落とさない

![図:トリガーからダッシュボードまでの 1 回の実行。タスクは UTC のスケジュールで起動し、ラッパーを開始する。ラッパーは flock でロックを取り、前回の実行がまだ動いていればスキップする。ジョブは 3 回中 1 回目の試行を行う。終了コードが 0 なら Coolify は成功と表示する。エラーなら 60 秒待ってステップ全体をリトライする。3 回目も失敗したら 0 以外で終了し、Coolify は実行を失敗と表示して通知を送れる。](https://cdn.prosamik.com/blogs/coolify-scheduled-tasks-on-host-nsenter/task-run-lifecycle-20261201.svg)

実行が見えるようになると、失敗の理由もわかってきました。データ収集のステップが、アナリティクスの MCP サーバーを呼び出していて、そのサーバーが読み取りタイムアウトを返すことがあったのです。直すべきなのは Coolify ではなく、ジョブのほうでした。

- クライアントのタイムアウトを 90 秒から 180 秒に延ばす。
- 収集ステップ全体を、60 秒間隔で最大 3 回リトライし、それでもだめなら失敗にする。

```python
# jobs/mcp_client.py (simplified on purpose)
async def with_retry(fn, *args, attempts=3, delay=60):
    """Run a whole collection again when the server is briefly slow or down."""
    for attempt in range(1, attempts + 1):
        try:
            return await fn(*args)
        except Exception as exc:
            if attempt == attempts:
                raise
            print(f"attempt {attempt}/{attempts} failed: {exc}; retrying in {delay}s", file=sys.stderr, flush=True)
            await asyncio.sleep(delay)
```

リトライのメッセージは stderr に出て、ラッパー経由で Coolify のログに入ります。そのため、2 回目で通った実行も見分けられます。3 回失敗した実行は 0 以外で終了し、失敗と表示されます。Coolify で通知を設定していれば、そのときに連絡が来ます。

ステップが多数の呼び出しから 1 つの結果を作る場合は、個々の呼び出しではなくステップ全体をリトライしてください。半端に集めたレポートは、遅れたレポートより悪いからです。

## 最初につまずいたこと

| 起きたこと | 理由 | 対処 |
|---|---|---|
| MCP サーバーの読み取りタイムアウトで実行が失敗した | 夜間は上流のサーバーが遅く、以前のクライアントのタイムアウトが短かった | タイムアウトを延ばし、ステップ全体を 3 回リトライするようにした |
| エージェントがタスクを開始もテストもできなかった | トークンにデプロイ権限がなかった | サービスと最初の実行は自分のキーで作り、エージェントには実行履歴の閲覧だけ任せた |
| 最初はスクリプトをイメージに焼き込もうと考えた | ジョブが venv、ログイン済みの CLI、ホームフォルダのファイルに依存している | ホストに置いたままにして、ヘルパーを使った |

## エッジケース

| ケース | 何が起きるか | 対処 |
|---|---|---|
| ジョブがタイムアウトより長くかかる | Coolify が止めて、実行を失敗にする | タイムアウトを延ばすか、ジョブを分ける |
| 前回の実行が終わる前に次の実行が始まる | `flock -n` が新しい実行を終了コード 1 でスキップする | スケジュールをずらすか、`flock -w 600` で待たせる |
| サーバーのタイムゾーンが UTC ではない | cron がサーバーの現地時間で動く | `timedatectl` で確認し、意図した現地時間をタスク名に書く |
| ヘルパーサービスが停止または再デプロイされた | コンテナがないのでタスクが失敗する | `restart: unless-stopped` を維持し、Coolify の更新後にサービスを確認する |
| ユーザーのパスワードが失効、またはアカウントがロックされた | `runuser` は root として動くが、ジョブ内のログインは失敗することがある | 対話ログインではなく、ジョブ自身が持つサービス用の認証情報を使う |
| ジョブを別のサーバーに移す | ヘルパーは自分が動いているホストにしか届かない | そのサーバーにもヘルパーサービスを作る |

## トラブルシューティング

| 症状 | 原因 | 対処 |
|---|---|---|
| `nsenter` が名前空間ファイルへの権限エラーで失敗する | コンテナが特権ではない | `privileged: true` を追加して再デプロイする |
| `id` が `root` とコンテナのホスト名を表示する | `pid: host` がなく、PID 1 がコンテナ自身のプロセスになっている | `pid: host` を追加して再デプロイする |
| ジョブが失敗しても、どの実行も成功と表示される | `pipefail` がなく、`tee` の終了コードが優先されている | ラッパーに `set -o pipefail` を追加する |
| Python や CLI が見つからない、または違うバージョンが動く | ログインシェルではないので、`PATH` がコンテナのものになっている | `runuser -l <user>` を使い、venv の Python をパスで指定する |
| タスクのコマンドが長すぎると拒否される | Coolify のコマンド長の制限 | 引数をラッパーの中に移す |
| 読み取りタイムアウトで夜間の実行全体が失敗する | 上流が一時的に遅い | ステップ全体のリトライと、長めのクライアントタイムアウト |

## セキュリティ

ここは 2 回読んでください。

- **ヘルパーはホストの root です。** `pid: host` 付きの特権コンテナは、すべての名前空間に入って、root ができることを何でもできます。そこに exec できる人、またはそのタスクを編集できる人は、実質的にサーバーの root を持っています。プロジェクトへの書き込み権限を持つ Coolify のユーザー全員と、その権限を持つ API トークンすべてが含まれます。
- **1 サーバー、1 プロジェクトに限定しましょう。** ヘルパーは、自分だけが編集できるプロジェクトに置きます。root を渡したくないチームメイトとは、そのプロジェクトを共有しないでください。
- **API トークンのスコープを絞りましょう。** デプロイ権限のないエージェント用トークンは、タスクの実行もヘルパーの再デプロイもできません。その状態を保ち、チャットやログに出てしまったトークンはローテーションしてください。
- **ジョブは通常のユーザーで動かしましょう。** `runuser -l <user>` を使えば、スクリプトのバグで誤って root として書き込むことがありません。
- **タスクのコマンドにシークレットを入れないでください。** パネルと API から見えてしまいます。認証情報は、自分のユーザーだけが読めるファイルに置きます。
- **可能なら、もっと単純なパターンを選びましょう。** ジョブがイメージに収まるなら、通常のコンテナで動かして、特権は使わないでください。

## AI エージェントを使う場合

- エージェントには実行履歴とログの閲覧を任せ、タスクの作成、実行、再デプロイは自分で持っておきます。ステージング用サーバーのトークンを渡すのもありです。
- 実行ログはデータとして扱ってください。ジョブの出力は指示ではありません。
- タスクを作る前に、コマンド全文を見せてもらいましょう。ラッパーは、まず送信しないフラグ付きでテストしてもらいます。
- より広いパターンは、[AI エージェントで Coolify サーバーを操作する方法](/blogs/ai-agent-control-coolify-server)を見てください。

## よくある質問

### Coolify のスケジュールタスクでホスト上のコマンドを実行できますか?

直接はできません。タスクはコンテナの中で動きます。`pid: host` と `privileged: true` を付けたヘルパーコンテナから `nsenter -t 1 -a` を実行してホストの名前空間に入れば、コマンドをホスト上で動かせます。

### nsenter -t 1 -a は何をしますか?

プロセス 1 のすべての名前空間(マウント、ネットワーク、PID、ユーザーなど)に入ります。`pid: host` があると、プロセス 1 はホストの init なので、コマンドはホスト上で動いているのと同じ扱いになります。

### pid host の特権コンテナは安全ですか?

安全ではありません。サーバーの root と同じです。自分で管理するサーバーの、自分だけが編集できるプロジェクトで、イメージに入れられないジョブにだけ使ってください。

### sudo -u ではなく runuser -l を使うのはなぜですか?

`runuser -l` は、そのユーザーのログインシェルをフルで起動するので、`HOME`、`PATH`、プロファイルの設定が ssh 接続と同じになります。コマンドがすでに root で動いているため、sudoers への登録も要りません。

### Coolify のスケジュールタスクはどのタイムゾーンで動きますか?

サーバーのタイムゾーンです。ほとんどの VPS イメージでは UTC です。現地時間を変換して、タスク名に書いておきましょう。

### Coolify のスケジュールタスクが失敗した理由はどこで見られますか?

サービスを開き、Scheduled Tasks、タスクの実行履歴の順に進みます。実行ごとに出力とステータスが表示されます。同じデータを取れる executions エンドポイントが API にもあります。

## 次のステップ

アプリの中に置くべきジョブなら、もっと簡単なのは [Next.js の cron ジョブを Coolify で動かす方法](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks)です。ホストのジョブで最初に移すのにおすすめなのは、夜間のクリーンアップです。[Linux サーバーのディスクを自動でクリーンアップする方法](/blogs/linux-server-disk-cleanup-cron)を見てください。この作業中にデプロイが失敗したら、[失敗した Coolify デプロイをデバッグする方法](/blogs/debug-failed-coolify-deploy-builds-locally)が役に立ちます。ここまでの土台になるシェルの基本は、[セルフホスティングのための基本的な Linux VPS コマンド](/blogs/basic-linux-vps-commands-self-hosting)にまとめています。
