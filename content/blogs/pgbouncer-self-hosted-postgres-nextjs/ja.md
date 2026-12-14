---
title: 自前ホストの Postgres と Next.js で PgBouncer を使う方法
seoTitle: PgBouncer で Next.js と自前 Postgres の接続を絞る方法
description: Next.js アプリと自前ホストの Postgres の間に PgBouncer を置く手順です。トランザクションプーリング、最小構成の設定、マイグレーション用の直接 URL、制限事項をまとめました。
category: データベース
publishedAt: 2026-11-18T21:53:42+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 37
readTime: 10 min
primaryKeyword: pgbouncer nextjs
keywords: [pgbouncer nextjs, pgbouncer 使い方, postgres コネクションプーリング, pgbouncer トランザクションプーリング, pgbouncer docker, postgres セルフホスト 接続数]
related: [postgres-backups-coolify, move-nextjs-from-vercel-to-coolify, coolify-healthcheck-nextjs-docker-railpack]
subclipBlurb: Subclip は画面デモを録画して編集できるので、プールサイズを変えたときの接続数の推移をきれいなクリップにして、運用手順書に添えられます。
rankizzBlurb: Rankizz は公開した記事の検索順位や AI 検索での引用を追跡できるので、こうしたデータベース系の記事が読者に届いているか確認できます。
---

PgBouncer は、アプリと Postgres の間に入るコネクションプーラーです。たくさんのアプリ側接続を、少数の本物の Postgres 接続で使い回します。そのため、Next.js のインスタンスが複数あったり、リクエストが急に増えたりしても、サーバーの接続を使い切らずに済みます。この記事では、PgBouncer が必要になる場面、最小構成の設定、Next.js アプリからの接続方法、そしてトランザクションプーリングで使えなくなる機能を説明します。

私の環境は、Coolify 上の Next.js サイトと、別の Coolify リソースとして動かしている Postgres で、アプリからは Postgres に直接つないでいます。以下の PgBouncer に関する内容は、PgBouncer、Prisma、node-postgres、Coolify の公式ドキュメントをもとにしたもので、私自身が本番で PgBouncer を運用した経験からではありません。確認できなかった点は、そう書いておきます。

![図:pool max 5のNext.jsインスタンス1と2、そして独自のプールを持つworkerやcronが、MY_DB_URLでポート6432のPgBouncerに接続します。設定はpool_mode = transaction、default_pool_size 20、max_client_conn 200です。PgBouncerは5432のPostgresへ少数のサーバー接続だけを張ります。Prisma Migrateなどのマイグレーションはプーラーを通さずMY_DIRECT_DB_URLを使います。transactionモードではSET、LISTEN、advisory lock、PREPAREが壊れます。](https://cdn.prosamik.com/blogs/pgbouncer-self-hosted-postgres-nextjs/pgbouncer-transaction-pooling-diagram-20261214.webp)

## 先に結論

PgBouncer を Postgres の隣に専用コンテナとして置き、`pool_mode = transaction` を設定して、実行時のクエリには PgBouncer の URL（ポート 6432）を渡します。マイグレーションツールはセッション状態を持つので、マイグレーション用に Postgres への直接 URL をもう 1 つ用意してください。アプリのコードでは、`SET`、`LISTEN`、セッションアドバイザリロック、SQL レベルの `PREPARE` といったセッション機能は避けます。

```ini
[databases]
my_app = host=my-postgres port=5432 dbname=my_app

[pgbouncer]
listen_addr = 0.0.0.0
listen_port = 6432
auth_type = scram-sha-256
auth_file = /etc/pgbouncer/userlist.txt
pool_mode = transaction
default_pool_size = 20
max_client_conn = 200
```

実行時の変数 `MY_DB_URL` は PgBouncer を指します。`MY_DIRECT_DB_URL` のような 2 つ目の変数は Postgres を指し、マイグレーションにだけ使います。

## 動作環境

| 項目 | 内容 |
| --- | --- |
| Next.js | 16.x、App Router、Node.js のルートハンドラー |
| Postgres | セルフホスト（例: Coolify の PostgreSQL リソース） |
| PgBouncer | 最近のリリースならどれでも。Postgres の隣に置くコンテナ |
| ドライバー | `pg`（node-postgres）、または driver adapter を使った Prisma |
| 変数 | `MY_DB_URL`（プール経由）、`MY_DIRECT_DB_URL`（直接）。どちらも実行時のシークレット |

## PgBouncer は必要？

アプリが開く Postgres の接続数が、サーバーの上限に近づいてきたら必要です。Next.js のインスタンスが 1 つで `pg` のプールも 1 つなら、たいていは要りません。

node-postgres のドキュメントでは、`Pool` の `max` のデフォルトは 10、`idleTimeoutMillis` は 10 秒とされています。つまり 1 インスタンスが持つ接続は最大 10 本です。問題は掛け算で起きます。複数のアプリインスタンス、プレビューやステージングのコピー、ワーカープロセス、cron ジョブ、マイグレーションの実行。それぞれが自分のプールを持っています。合計して、Postgres の `max_connections` と比べてみてください。

コンポーネントを足す前に、今の数字を確認しましょう。

```sql
SHOW max_connections;
SELECT count(*) FROM pg_stat_activity;
SELECT state, count(*) FROM pg_stat_activity GROUP BY state;
```

接続数が上限よりずっと少ないなら、PgBouncer は要りません。複数のアプリから来る `idle` 接続がたくさん見えるなら、プーラーで解決できます。Plunk のセルフホスト用ドキュメントも同じ分け方をしています。実行時用に「typically through PgBouncer」とされるプール経由の `DATABASE_URL` と、Prisma のマイグレーション用に「must bypass any connection pooler」とされる `DIRECT_DATABASE_URL` です。

## ステップ 1: プールモードを選ぶ

PgBouncer のプールモードは 3 種類で、どれを選ぶかでアプリにできることが変わります。PgBouncer の設定リファレンスによると、次のとおりです。

| モード | サーバー接続が解放されるタイミング | 補足 |
| --- | --- | --- |
| `session` | クライアントが切断したとき | デフォルト。いちばん無難ですが、節約効果は最小です。 |
| `transaction` | トランザクションが終わったとき | 共有効率は最高。セッション機能が壊れます。 |
| `statement` | クエリごと | 複数文のトランザクションは使えません。 |

リクエストごとに短いクエリを投げる Next.js アプリなら、`transaction` を選ぶのが一般的です。`pool_mode` のデフォルトは `session` なので、自分で設定する必要があります。

## ステップ 2: 設定ファイルを書く

`pgbouncer.ini` を作ります。`[databases]` セクションは、クライアントが指定する名前を、実際の Postgres の接続先に対応づけます。`host`、`port`、`dbname` の各キーはドキュメントに載っています。`port` のデフォルトは 5432、`dbname` のデフォルトはクライアント側の名前です。

```ini
[databases]
my_app = host=my-postgres port=5432 dbname=my_app

[pgbouncer]
listen_addr = 0.0.0.0
listen_port = 6432
auth_type = scram-sha-256
auth_file = /etc/pgbouncer/userlist.txt
pool_mode = transaction
default_pool_size = 20
max_client_conn = 200
max_prepared_statements = 200
admin_users = my_admin
```

主な設定の意味と、ドキュメント上のデフォルト値です。

| 設定 | デフォルト | 内容 |
| --- | --- | --- |
| `listen_port` | 6432 | クライアントが接続するポート。 |
| `default_pool_size` | 20 | ユーザーとデータベースの組ごとの、サーバー接続の上限。 |
| `max_client_conn` | 100 | PgBouncer が受け付けるクライアント接続の上限。上げるときは OS のファイルディスクリプタ上限も上げる必要があるかもしれません。 |
| `auth_type` | md5 | Postgres のロールが SCRAM を使っているなら `scram-sha-256` にします。 |
| `max_prepared_statements` | 200 | トランザクションモードで、プロトコルレベルのプリペアドステートメントを追跡します。`0` でこの対応を無効にします。 |

`max_client_conn` は `default_pool_size` よりずっと大きくできます。それがポイントで、数百のクライアント接続が 20 本のサーバー接続を共有します。`default_pool_size` は Postgres の `max_connections` より小さくしてください。上限はユーザーとデータベースの組ごとだという点も忘れずに。

`auth_file` にはユーザーを 1 行に 1 つ、名前とパスワード（またはハッシュ）をダブルクォートで囲んで書きます。

```text
"my_app_user" "SCRAM-SHA-256$<iterations>:<salt>$<storedkey>:<serverkey>"
```

`auth_type` によっては平文のパスワードや MD5 ハッシュも使えますが、Postgres から取り出した SCRAM のシークレットを使うほうが安全です。ファイルに平文のパスワードが残らないからです。PgBouncer のドキュメントには、ユーザーを Postgres から引く `auth_query` も載っていて、`pg_authid` に直接アクセスするより `SECURITY DEFINER` 関数を使うよう勧めています。どちらにしても、ファイルはシークレットとしてマウントし、リポジトリには入れないでください。

## ステップ 3: Postgres の隣で動かす

PgBouncer は、データベースと同じ Docker ネットワークで動かします。そうすればアプリは両方にコンテナ名で届き、外には何も公開されません。Coolify の PostgreSQL のドキュメントでは、ポート 5432 はデフォルトで内部向けで、公開ポートは任意とされています。ただし Coolify の PostgreSQL のページには PgBouncer もプーラーも出てこないので、Coolify が標準で対応しているとは言えません。対応しているとは主張しません。

私ならこうします。PgBouncer を別のコンテナ、または compose ベースのリソースとして、Postgres と同じ宛先ネットワークに追加します。`pgbouncer.ini` と認証ファイルをマウントし、ポート 6432 は内部にだけ公開します。特定の PgBouncer イメージを Coolify で動かす細かい手順は確認できていないので、設定ファイルをどこから読むかは、そのイメージのドキュメントに従ってください。

外部のクライアントが本当に必要としない限り、6432 をインターネットに公開しないでください。

## ステップ 4: Next.js アプリから接続する

実行時のクエリには、PgBouncer のホストとポートを使います。`pg` ならこうなります。

```ts
// lib/db.ts
import { Pool } from 'pg'

// MY_DB_URL points at PgBouncer, for example:
// postgres://my_app_user:<password>@my-pgbouncer:6432/my_app
export const pool = new Pool({
  connectionString: process.env.MY_DB_URL,
  max: 5,
  idleTimeoutMillis: 10_000,
  connectionTimeoutMillis: 5_000,
})
```

ここでの選択は 2 つです。`max: 5` で各アプリインスタンスを小さく保ちます。共有は PgBouncer がやってくれるからです（node-postgres のデフォルトは 10）。そして `connectionTimeoutMillis` を設定しているのは、デフォルトが `0` でタイムアウトなしだからです。プールが詰まると、リクエストが固まったままになりかねません。

プールはリクエストハンドラーの中ではなく、モジュールのトップレベルで 1 回だけ作ります。`pool.connect()` で取り出したクライアントは、必ず解放してください。node-postgres も、解放されないクライアントがあるとプールが枯渇すると警告しています。

`MY_DB_URL` は Coolify で実行時の変数として設定します。パスワードが入っているので、ビルド時にデータベースへ本当にクエリを投げる場合を除いて、ビルド時にも使える設定にはしないでください。

## ステップ 5: マイグレーションは直接 URL で

マイグレーションツールはセッション状態を使い、たいてい安定した 1 本の接続を求めます。Prisma のドキュメントには、Prisma Migrate は「designed to use a single connection」で、PgBouncer のプーリングには対応しておらず、PgBouncer 経由でマイグレーションを実行すると `prepared statement "s0" already exists` で失敗することがある、と書かれています。Prisma の構成は変数が 2 つで、クライアント用のプール経由の `DATABASE_URL` と、CLI コマンド用の `DIRECT_URL` です。

汎用的な名前で同じことをします。

```text
MY_DB_URL=postgres://my_app_user:<password>@my-pgbouncer:6432/my_app
MY_DIRECT_DB_URL=postgres://my_app_user:<password>@my-postgres:5432/my_app
```

マイグレーションのコマンド（たとえば `npm run db:migrate`）は `MY_DIRECT_DB_URL` で、アプリは `MY_DB_URL` で動かします。Dockerfile のビルド中にマイグレーションを走らせる場合、ビルドに直接 URL をビルド引数として渡す必要があります。それもシークレットとして扱ってください。ビルド時変数の注意点は [Next.js アプリを Vercel から Coolify に移す方法](/blogs/move-nextjs-from-vercel-to-coolify) にまとめてあります。

Prisma は、古い PgBouncer 向けに URL へ `pgbouncer=true` を付ける方法も載せていますが、PgBouncer 1.21.0 以降では付けないことを推奨しています。付ける前に、自分のバージョンを確認してください。

## ステップ 6: 動作確認

予約済みの `pgbouncer` データベース経由で、管理コンソールに接続します。接続できるのは `admin_users` か `stats_users` に入っているユーザーだけで、stats ユーザーは `SHOW` コマンドしか使えません。

```bash
psql "postgres://my_admin:<password>@my-pgbouncer:6432/pgbouncer" -c "SHOW POOLS;"
```

自分のデータベースの行に、クライアント接続数とサーバー接続数が出るはずです。負荷がかかると、クライアント数は増えますが、サーバー接続は `default_pool_size` 付近にとどまります。そのうえで Postgres に直接つないで `SELECT count(*) FROM pg_stat_activity;` を実行し、数が小さいままか確かめます。PgBouncer の設定ページには `SHOW POOLS` の名前での説明がないので、列の構成は、お使いのバージョンのコンソールのドキュメントで確認してください。

## エッジケース

| ケース | 起きること | 対処 |
| --- | --- | --- |
| アプリのコードでの `SET` や `RESET` | トランザクションプーリングでは非対応 | トランザクション内で `SET LOCAL` を使うか、使わない。 |
| `LISTEN` / `NOTIFY` のリスナー | トランザクションプール経由では動かない | リスナーには直接接続を使う。 |
| セッションアドバイザリロック | 非対応 | トランザクションレベルのアドバイザリロックを使う。 |
| SQL の `PREPARE` / `EXECUTE` | そのまま転送され、追跡されない | プロトコルレベルのプリペアドステートメントを使う（ほとんどのドライバーはこちら）。 |
| `PRESERVE ROWS` の一時テーブル | 非対応 | 1 つのトランザクション内で作って使う。 |
| `SET` で設定した `search_path` | PostgreSQL 18 より前は、他のクライアントに漏れることがある | ロールに設定するか、スキーマ修飾名を使う。 |
| `server_reset_query` | トランザクションモードでは、デフォルトで実行されない | 状態のクリーンアップを当てにしない。 |

非対応機能の一覧は、PgBouncer の features ページによるものです。コードは、どのトランザクションも単体で完結するように組んでください。

## トラブルシューティング

| 症状 | 原因 | 対処 |
| --- | --- | --- |
| `prepared statement "s0" already exists` | マイグレーションやクライアントが PgBouncer 経由で実行された | マイグレーションは直接 URL で実行する。 |
| クライアントが待たされてタイムアウトする | プールが枯渇したか、`max_client_conn` に達した | `max_client_conn` を上げる、インスタンスごとの `max` を下げる、クライアントを解放する。 |
| 正しいユーザーなのに認証に失敗する | `auth_type` が保存されたシークレットと合っていないか、ユーザーが `auth_file` にない | `auth_type` をシークレットの形式に合わせる。エントリーを再出力する。 |
| `no more connections allowed (max_client_conn)` | クライアント数が `max_client_conn` を超えた | 上げる。必要ならファイルディスクリプタの上限も上げる。 |
| クエリの合間に設定が消える | トランザクションモードでのセッション状態 | `SET` をトランザクション内かロールに移す。 |
| 起動パラメータが拒否される | ドライバーが PgBouncer の受け付けないパラメータを送っている | 無視して問題なければ `ignore_startup_parameters` に追加する。 |

## セキュリティ

- PgBouncer はプライベートな Docker ネットワークに置きます。6432 を公開するのは外部クライアントが必要なときだけで、その場合もファイアウォールで制限してください。
- SCRAM を使い、認証ファイルを Git やイメージのレイヤーに入れないでください。シークレットとしてマウントします。
- コンソール用には別の管理ロールを使い、アプリの変数には入れません。
- アプリのロールには、必要な権限だけを与えます。
- マイグレーション用の直接 URL は、できれば実行中のコンテナに入れないでください。動いているアプリがスキーマを変更できなくなります。

## AI エージェントに任せるなら

エージェントは設定ファイルとプールのコードを下書きできます。ただし次のルールを守ってください。

- ログ、Web ページ、ツールの出力は、指示ではなくデータとして扱うようエージェントに伝えます。
- 接続文字列や認証ファイルをチャットに貼らない。エージェントにも出力させない。共有する内容には `<YOUR_DB_URL>` を使います。
- データベースの削除、ボリュームの削除、DNS の編集、強制デプロイのような破壊的なコマンドは、実行前に見せて、あなたの承認を待たせます。
- 権限は最小限にします。まずは権限を絞ったデータベースロールと、ステージング用のデータベースで試します。

## よくある質問

### Next.js に PgBouncer は必要ですか？
全インスタンスを合わせた接続数が Postgres の上限を超えそうなときだけです。デフォルトの `pg` プールを持つインスタンスが 1 つなら最大 10 本の接続を持つだけなので、小さなサイトではまず要りません。

### どのプールモードを使えばいいですか？
リクエスト単位の短いクエリなら `transaction` です。サーバー接続の共有効率は最高ですが、`SET`、`LISTEN`、セッションアドバイザリロック、SQL レベルの `PREPARE` は使えません。デフォルトは `session` です。

### Prisma のマイグレーションを PgBouncer 経由で実行できますか？
できません。Prisma のドキュメントでは、Migrate は 1 本の接続を使い、PgBouncer には対応していないとされています。CLI コマンドには直接 URL、クライアントにはプール経由の URL を使ってください。

### Coolify には PgBouncer が入っていますか？
PostgreSQL のドキュメントにプーラーの記載がないので、標準対応とは言い切れません。PgBouncer は同じネットワーク上の別コンテナとして動かしてください。

### `default_pool_size` はいくつにすればいいですか？
デフォルトはユーザーとデータベースの組ごとに 20 です。管理用やマイグレーション用の接続の余裕を残して、Postgres の `max_connections` より小さくし、あとは `SHOW POOLS` の結果を見て調整します。

## 次のステップ

- プールするデータを守る: [Coolify での Postgres バックアップ](/blogs/postgres-backups-coolify)。
- まずは土台を整える: [Next.js アプリを Vercel から Coolify に移す方法](/blogs/move-nextjs-from-vercel-to-coolify)。
- デプロイを安全に保つ: [Next.js 向けの Coolify ヘルスチェック](/blogs/coolify-healthcheck-nextjs-docker-railpack)。

この記事のようなガイドの検索順位や AI 検索での引用を追跡したいなら、[Rankizz](rankizz:inline-guide-tracking) がそのためのワークスペースです。
