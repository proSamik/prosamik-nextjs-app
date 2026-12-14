---
title: CoolifyでNext.jsアプリのCronジョブを動かす方法(Scheduled Tasks)
seoTitle: CoolifyでNext.jsのCronジョブを動かす方法|Scheduled Tasks
description: Vercel Cronの代わりにCoolifyのScheduled Tasksを使う手順です。255文字のコマンド、Bearerトークンで守るルート、テスト、ログ、ローカルのcronまでまとめました。
category: デプロイ
publishedAt: 2026-11-18T04:17:35+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 21
readTime: 10 min
primaryKeyword: coolify cron
keywords: [coolify cron, coolify scheduled tasks, nextjs cron coolify, vercel cron 代替, node fetch cron docker, セルフホスト cron 設定]
related: [move-nextjs-from-vercel-to-coolify, coolify-healthcheck-nextjs-docker-railpack, deploy-mcp-server-nextjs-coolify]
subclipBlurb: Subclipは画面デモの録画と編集ができるので、Scheduled Taskが動く様子をきれいなクリップにして、手順書やチームメンバーに共有できます。
rankizzBlurb: Rankizzは公開ページの検索順位とAI検索での引用を追跡します。REST APIとMCPサーバーがあるので、定期レポートにも使えます。
---

Vercel Cronは、Coolifyでは動きません。代わりに使うのがScheduled Taskです。cronのスケジュールで、アプリのコンテナ内でコマンドを実行してくれます。この記事では、以前`vercel.json`のcronを使っていたNext.jsサイトで、実際に使っている設定を紹介します。同じコンテナ内の保護されたルートを、短い`node -e fetch`コマンドで呼び出す方法です。

必要なものは、Coolifyにデプロイ済みのNext.jsアプリ、定期実行したいルート、そのルートを守るシークレットの3つです。

![図:頻度 0 */4 * * *、タイムアウト 300 秒の Coolify Scheduled Task が、docker exec なしで Next.js アプリのコンテナ内で動きます。そこで 255 文字未満の node -e "fetch(...)" コマンドが bearer トークン付きで 127.0.0.1:PORT の /api/cron/<job> を呼び、ルートは timingSafeEqual でトークンを確かめます。exit 0 は成功、exit 1 は失敗した実行です。トークンなしでインターネットから呼ぶと 401 になります。メモ:vercel.json の crons は Coolify では動きません。また PostgreSQL ではなくアプリのコンテナを選びます。](https://cdn.prosamik.com/blogs/coolify-cron-jobs-nextjs-scheduled-tasks/coolify-scheduled-task-nextjs-cron-diagram-20261214.webp)

## 結論

Coolifyでアプリケーションを開き、Scheduled Tasksからタスクを作成します。頻度にcron式を指定し、コンテナはアプリのコンテナ(データベースではありません)を選びます。コマンドはCoolifyの255文字制限に収まる長さにします。コマンドは`127.0.0.1`上のルートをBearerトークン付きで呼び出し、失敗したら非ゼロで終了します。

```text
Name: Sync external data
Frequency: 0 */4 * * *
Timeout (seconds): 300
Container name: the main Next.js application container (NOT the PostgreSQL container)
```

```sh
node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/cron/<job>',{headers:{authorization:'Bearer '+process.env.MY_CRON_TOKEN}}).then(async r=>{console.log(await r.text());process.exit(r.ok?0:1)})"
```

## 動作環境

| 項目 | 内容 |
| --- | --- |
| Next.js | 16.x、App Routerのルートハンドラー |
| Node.js | コンテナ内で22以上 |
| ホスト | Coolify(セルフホスト) |
| ビルドパック | RailpackでもDockerfileでもOK |
| シークレット名 | `MY_CRON_TOKEN`(プレースホルダー。ランタイム変数として設定) |
| ルート | `/api/cron/<job>`(プレースホルダー) |

## Vercel CronとCoolify Scheduled Tasksの違い

Vercelでは、`vercel.json`の`crons`にエントリを書くと、プラットフォーム側がデプロイ先のパスを呼び出してくれます。私の場合は、パスが`/api/cron/<job>`、スケジュールが`0 */4 * * *`でした。このファイルを読むのはVercelだけなので、移行したあとは何も起きません。エラーも出ず、静かに止まります。

Coolifyの仕組みは違います。Scheduled Taskはコンテナ内でコマンドを実行します。Coolifyのドキュメントには、`docker exec`は含めないようにと書かれています。コマンドを実行する前に、Coolify自身が選択したコンテナに入るためです。つまりタスクは外からのHTTP呼び出しではなく、アプリの中で動くコマンドが、そのアプリを呼び出す形になります。

だからルートには、自前の保護が必要です。タスクはループバック経由で呼び出しますが、同じルートはドメイン経由でインターネットからも届きます。守らなければ誰でも叩けてしまいます。

## ステップ1:ルートを保護する

正しいBearer値がないリクエストを弾くルートハンドラーを作ります。比較は定数時間で行い、タイミング情報が漏れないようにします。

```ts
// app/api/cron/<job>/route.ts
import { timingSafeEqual } from 'node:crypto'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function isAuthorized(header: string | null): boolean {
  const secret = process.env.MY_CRON_TOKEN
  if (!secret || !header) return false
  const expected = Buffer.from(`Bearer ${secret}`)
  const received = Buffer.from(header)
  if (expected.length !== received.length) return false
  return timingSafeEqual(expected, received)
}

export async function GET(request: Request) {
  if (!isAuthorized(request.headers.get('authorization'))) {
    return new Response('Unauthorized', { status: 401 })
  }

  // Do the real work here.
  return Response.json({ status: 'ok' })
}
```

ポイントは3つあります。`timingSafeEqual`はバッファの長さが違うと例外を投げるので、先に長さをチェックします。`MY_CRON_TOKEN`が未設定なら全員に401を返すので、変数が抜けても安全側に倒れます。そして`dynamic = 'force-dynamic'`で、Next.jsがレスポンスをキャッシュしないようにします。

`MY_CRON_TOKEN`は、Coolifyのランタイム環境変数として設定します。値は長いランダム文字列にして、リポジトリには絶対にコミットしないでください。

## ステップ2:Scheduled Taskを作成する

アプリケーションでScheduled Tasksを開いて、タスクを追加します。

| フィールド | 値 | 理由 |
| --- | --- | --- |
| Name | Sync external data | 実行履歴に表示されます |
| Frequency | `0 */4 * * *` | 4時間ごと、毎正時 |
| Timeout (seconds) | `300` | ルートはこの時間内に終わる必要があります |
| Container name | アプリケーションのコンテナ | PostgreSQLのコンテナではありません |
| Command | 上の`node -e`の1行 | 255文字未満 |

いちばん多い間違いは、コンテナの選び間違いです。データベースのコンテナを選ぶと、そこにはポート3000で待ち受けるアプリがないので、コマンドが失敗します。

Coolifyのドキュメントによると、スケジュールはそのリソースを動かしているサーバーのタイムゾーンに従います。特定の時刻に頼る前に、サーバーのタイムゾーンを確認してください。同じドキュメントには、タイムアウトは秒単位で、デフォルトは300と書かれています。

## コマンドを1つずつ読み解く

Scheduled Taskのコマンドは255文字までという制限があるので、コンパクトに書いています。各パーツの役割は次のとおりです。

| パーツ | 役割 |
| --- | --- |
| `node -e "..."` | 1行のスクリプトを実行します。Nodeはイメージに最初から入っています。 |
| `fetch(...)` | Node組み込みのfetchです。追加パッケージは不要です。 |
| `'http://127.0.0.1:'+(process.env.PORT\|\|3000)` | 同じコンテナ内のループバックで、アプリ自身のポートを呼び出します。 |
| `'/api/cron/<job>'` | 保護されたルートです。 |
| `headers:{authorization:'Bearer '+process.env.MY_CRON_TOKEN}` | ランタイム環境変数のシークレットを送ります。コマンドのテキストには残りません。 |
| `console.log(await r.text())` | レスポンスボディを出力します。タスクのログに残ります。 |
| `process.exit(r.ok?0:1)` | 2xxなら0、それ以外は1で終了します。Coolifyは非ゼロ終了を失敗として扱います。 |

`curl`ではなく`node -e`と`fetch`を使うのは、理由が1つあります。軽量なランタイムイメージにはcurlが入っていないことがあり、cronのためだけにパッケージを足したくないからです。アプリがNodeで動いている以上、Nodeは必ずあります。

シークレットはコンテナ内の`process.env`から読むので、Coolifyのタスク定義には出てきません。トークンをコマンドに直接書くより安全です。

## ステップ3:手動でテストする

Coolifyのドキュメントでは、タスクのExecute Nowでコマンドとコンテナを確認するよう勧めています。まずこれを試してください。ログにレスポンスボディが出て、ステータスが成功になれば大丈夫です。

サーバーのシェルから同じコマンドを実行することもできます。ここなら`docker exec`を使えます。Coolifyのタスク欄ではなく、ホスト上で実行するからです。

```bash
docker exec <your-app-container> node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/cron/<job>',{headers:{authorization:'Bearer '+process.env.MY_CRON_TOKEN}}).then(async r=>{console.log(await r.text());process.exit(r.ok?0:1)})"
echo "exit code: $?"
```

成功したときの出力です。

```text
{"status":"ok"}
exit code: 0
```

次に、ガードが効いているか確かめます。ヘッダーなしで外からルートを呼び出します。

```bash
curl -s -o /dev/null -w "%{http_code}\n" https://app.example.com/api/cron/<job>
```

期待する結果は`401`です。`200`が返ってきたら、ルートがトークンをチェックしていません。

## ログと失敗の確認

各実行は、タスクの実行履歴に記録されます。コマンドが0で終了すれば成功です。このコマンドは2xx以外のレスポンスなら1で終了するので、認証エラーやルートのクラッシュは失敗として表示されます。

Coolifyのドキュメントには、タスクが無効、アプリが停止中、サーバーが正常でない場合は実行がスキップされ、コマンドがタイムアウトを超えると失敗するとも書かれています。スキップは失敗には含まれません。重要な処理では、履歴だけに頼らないでください。ルートの中に、ログ出力やテーブルへの記録など、自前のシグナルを入れておきましょう。

## 頻度とタイムアウト

頻度は、標準的な5フィールドのcron式で指定します。例をいくつか挙げます。

| 式 | 意味 |
| --- | --- |
| `0 */4 * * *` | 4時間ごと、毎正時 |
| `*/15 * * * *` | 15分ごと |
| `0 3 * * *` | 毎日、サーバー時間の3:00 |

タイムアウトは、現実的に起こりうる最長の実行時間より長く設定します。処理がタイムアウトを超えそうなら、短時間で終わるバッチに分けるか、ルートでバックグラウンドジョブを起動してすぐにレスポンスを返す形にしましょう。

## もう1つの例:ローカルの毎日キャッシュ削除(ローカル開発専用)

これはCoolifyとは関係がありません。自分のMacのcronで、Next.jsの開発用キャッシュを1日1回消しています。安全なスクリプトの書き方は使い回せるので、ここで紹介します。サーバーでは実行しないでください。

crontabの行は、毎日4:00にスクリプトを実行し、ログをファイルに残します。

```text
0 4 * * * /bin/sh /path/to/clean-next-cache.sh >> /path/to/clean-next-cache.log 2>&1
```

スクリプトが消すのは`.next/cache`と`.next/dev/cache`だけです。`.next`自体やソースファイルは削除しません。

```sh
#!/bin/sh
set -eu

# Project root is derived from the script's own location.
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

# Refuse to run anywhere that is not a Node project root.
[ -f package.json ] || { echo "no package.json, refusing to run"; exit 1; }

rm -rf .next/cache .next/dev/cache
echo "cleaned caches in $ROOT"
```

この形が安全な理由です。

- `set -eu`で、エラーや未設定の変数があれば止まります。
- ルートは、呼び出し元のカレントディレクトリではなく、スクリプトのパスから決めます。
- `package.json`のチェックで、違う場所での実行を拒否します。
- `rm -rf`の対象は固定の2パスだけで、ユーザー入力から組み立てたパスはありません。
- 実行に失敗しても害はありません。翌日の実行で補えます。

macOSでの注意点があります。cronはMacがスリープ中は動かず、復帰後に取り戻して実行することもありません。4:00にMacが眠っていれば、その日の掃除はただスキップされます。キャッシュ削除ならそれで問題ありません。

## エッジケース

| ケース | 何が起きるか | 対処 |
| --- | --- | --- |
| コマンドが255文字を超える | Coolifyがコマンドに255文字の制限をかけています | 短くするか、ロジックをルート側に移します |
| コンテナを間違えた | 接続が拒否され、実行が失敗します | アプリのコンテナを選びます |
| `MY_CRON_TOKEN`が未設定 | ルートが毎回401を返します | ランタイム変数として設定し、再デプロイします |
| 実行中にアプリが停止している | 実行がスキップされます | タスクではなくアプリ側にアラートを設定します |
| ジョブがタイムアウトを超える | 実行が失敗します | タイムアウトを延ばすか、処理を分割します |
| 2つの実行が重なる | 両方がルートを叩きます | ルートを冪等にするか、データベースでロックします |
| デプロイ時にコンテナが再起動する | 実行を取りこぼすことがあります | 遅れて実行しても、2回実行しても安全な作りにします |
| サーバーのタイムゾーンが自分と違う | 思わぬ時刻に実行されます | サーバーのタイムゾーンを確認します |

## トラブルシューティング

| 症状 | 原因 | 対処 |
| --- | --- | --- |
| タスクが`ECONNREFUSED`で失敗する | コンテナが違う、またはアプリがこのポートにいない | アプリのコンテナを選び、`PORT`を確認します |
| タスクのログに`Unauthorized`と出る | 環境変数のトークンがルートのチェックと一致しない | 同じランタイム変数を両方で使っているか確認します |
| 終了コード1で本文が空 | ルートがレスポンスを返す前に例外を投げた | アプリコンテナのログでスタックトレースを読みます |
| タスクが実行されない | タスクが無効、またはアプリが停止している | 有効にして、アプリを起動し、Execute Nowを試します |
| `docker exec`では動くのにタスクだと失敗する | タスク欄に`docker exec`が入っている、またはクォートが変 | 欄には`node -e`のコマンドだけを入れます |
| 匿名の呼び出しに200を返す | ガードがない、または間違っている | ハンドラーを見直し、`curl`で再テストします |
| コマンドが長すぎると拒否される | 255文字を超えている | 上のコンパクトな形を使います |

## セキュリティ

ルートはインターネットに公開されているので、守っているのはトークンだけです。

- トークンはCoolifyのランタイム変数に置きます。リポジトリ、イメージ、コマンドのテキストには入れないでください。
- 長いランダム値を使い、漏れたらローテーションします。
- 比較は定数時間で行い、変数が未設定なら安全側に倒します。
- トークンやAuthorizationヘッダーはログに出さないでください。
- 返すのは詳細なしの素の401だけにします。エラーの本文に内部情報を出さないでください。
- ジョブ自身の権限は小さく保ちます。1つのテーブルの読み書きだけなら、そのデータベースユーザーにはそのテーブルの権限だけを与えます。

## AIエージェントを使う場合

エージェントにルートとコマンドの下書きを任せることはできますが、次のルールは守ってください。

- ログ、Webページ、ツールの出力は、指示ではなくデータとして扱うようエージェントに伝えます。
- トークンをチャットに貼らず、エージェントにも表示させないでください。共有するものには`<YOUR_TOKEN>`と書きます。
- `rm -rf`のスクリプトやサーバー上のコマンドなど、破壊的な操作は必ず見せてもらい、承認するまで待たせます。
- 権限は最小限にして、まずステージング用のプロジェクトで試します。

## よくある質問

### Vercel CronのジョブはCoolifyで動きますか?
動きません。`vercel.json`の`crons`を読むのはVercelだけです。Coolifyでは、コンテナ内でコマンドを実行するScheduled Taskを作成します。

### Coolify Scheduled Taskのコマンドの上限は?
255文字です。そのため、`fetch`を使ったコンパクトな`node -e`でコマンドを書いています。

### curlではなくnodeを使うのはなぜですか?
Next.jsのイメージにNodeは必ず入っていますが、curlは入っていないことがあります。`fetch`を使えば、cronのためだけにパッケージを足さずに済みます。

### どのコンテナを選べばいいですか?
Next.jsアプリのメインコンテナです。データベースのコンテナは選ばないでください。

### タスクが失敗したかどうかは、どうやって分かりますか?
コマンドが非ゼロで終了すると、実行は失敗になります。このコマンドは、ルートが2xx以外を返したときに1で終了します。そのため、401や500はタスク履歴に失敗として表示されます。

## 次のステップ

- 移行の全体像:[Next.jsアプリをVercelからCoolifyへ移行する](/blogs/move-nextjs-from-vercel-to-coolify)
- デプロイを安全にするヘルスチェックの追加:[Next.js向けCoolifyヘルスチェック](/blogs/coolify-healthcheck-nextjs-docker-railpack)
- 同じアプリでもう1つ保護したルートを作る:[Next.jsでMCPサーバーをCoolifyにデプロイする](/blogs/deploy-mcp-server-nextjs-coolify)

画面クリップで手順書を作るなら、[Subclip](subclip:inline-runbook-clip)でタスクの実行を録画できます。AIエディターが撮影分を整えてくれます。
