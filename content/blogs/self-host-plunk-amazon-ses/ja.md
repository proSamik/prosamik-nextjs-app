---
title: PlunkをAmazon SESでセルフホストする方法
seoTitle: PlunkをAmazon SESでセルフホストする方法(Docker構成)
description: メール配信基盤Plunkを、Docker ComposeとAmazon SESでセルフホストする手順です。ドメイン、環境変数、IAM、SNS Webhook、サンドボックス解除、DNS確認までまとめました。
category: セルフホスティング
publishedAt: 2026-11-18T21:37:02+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 40
readTime: 11 min
primaryKeyword: plunk セルフホスト
keywords: [plunk セルフホスト, plunk amazon ses, plunk docker compose, オープンソース メール配信, ses サンドボックス 解除]
related: [move-nextjs-from-vercel-to-coolify, coolify-cron-jobs-nextjs-scheduled-tasks, postgres-backups-coolify]
subclipBlurb: Subclip は画面デモを録画して編集できるので、DNS や SES コンソールの操作を一度撮っておけば、きれいな手順動画としてチームに共有できます。
rankizzBlurb: Rankizz は公開したページの検索順位や AI 検索での引用状況を追跡できるので、このようなセルフホスト解説の記事と相性がいいです。
---

Plunk は、トランザクションメール、コンタクト、セグメント、キャンペーン、オートメーションを扱えるオープンソースのメール配信基盤です。セルフホストでは、アプリ本体とデータベースを自分で動かし、実際の送信は Amazon SES が担当します。この記事では、公式ドキュメントにある構成を順に見ていきます。Docker Compose、環境変数、SES 側の設定、DNS、サンドボックスの順です。

私は Plunk のツールを使っていて、Coolify のサーバーも持っています。ただ、セルフホストした Plunk を本番運用している、とまでは言えません。以下の内容はすべて、2026年11月に確認した Plunk 公式のセルフホスト用ドキュメントと AWS SES のドキュメントに基づいています。Plunk は活発に開発されているので、ファイル名やデフォルト値は最新のドキュメントで確かめ直してください。

![図:app、api、docs、wwwのサブドメインはTLSを終端するリバースプロキシに向き、プロキシがポート80をDocker Compose内のplunkサービスへ渡します。隣のPostgres 16、Redis 7、Minio、ntfyは内部だけで動きます。plunkはIAMキーでAmazon SESからメールを送り、SESはconfiguration setsを通してイベントをSNSトピックへ流し、SNSが/webhooks/snsを呼び返します。DNSにはPlunkが表示するDKIMレコードを置き、SESがドメインを検証します。](https://cdn.prosamik.com/blogs/self-host-plunk-amazon-ses/plunk-amazon-ses-architecture-diagram-20261214.webp)

## クイックアンサー

Plunk リポジトリの `next` ブランチから `docker-compose.yml` をダウンロードし、ドキュメントにある環境変数を設定して `docker compose up -d` を実行します。そのうえで、各サービス(ダッシュボード、API、ドキュメント、ランディング)にサブドメインを割り当てます。SES 用の IAM ユーザー、`/webhooks/sns` への HTTPS サブスクリプションを持つ SNS トピック、設定セットを2つ作ります。Plunk のダッシュボードで送信元ドメインを追加し、表示された DNS レコードを公開します。サンドボックスを抜けるには、SES の本番アクセスをリクエストします。

```bash
docker compose up -d
docker compose ps
curl -s https://api.example.com/health
```

## 環境

| 項目 | 値 |
| --- | --- |
| ホスト | Docker と Docker Compose が入った VPS(Coolify でも動きます。後述) |
| Plunk | セルフホスト、`next` ブランチの Docker Compose |
| 送信 | Amazon SES、1リージョン |
| ドメイン | `app.example.com`、`api.example.com`、ドキュメントとランディング用のサブドメイン |
| シークレット | ホスト側の変数として設定し、Git には入れない |

## 動かすもの

Plunk の Docker ドキュメントによると、構成は次のサービスです。`plunk`(API、Web アプリ、ランディング、Wiki、SMTP、nginx を含む)、`postgres`(PostgreSQL 16)、`redis`(キュー用の Redis 7)、`minio`(S3 互換ストレージ)、`ntfy`(通知)。

ドキュメントに載っているポートは次のとおりです。nginx(HTTP)が 80、暗黙の TLS を使う SMTP が 465、STARTTLS の SMTP が 587、API が 8080(nginx 経由でプロキシされるので、通常は公開しません)、Minio の API とウェブコンソールが 9000 と 9001。Postgres、Redis、Minio は、デフォルトでは Docker ネットワークの内側に閉じています。リバースプロキシの背後に置くなら、公開するのは 80 番だけです。SMTP を使う場合に限り、465 と 587 も開けます。

ドキュメントが挙げる要件は、Docker と Docker Compose、AWS SES のアカウント、そして自分で管理できるドメイン(サービスごとにサブドメイン)です。

## ステップ1: ドメインを決める

サービスごとにサブドメインを1つ使います。ドキュメントでは次のとおりです。

| サブドメイン | サービス |
| --- | --- |
| `app.example.com` | ダッシュボード |
| `api.example.com` | API |
| `docs.example.com` | ドキュメント |
| `www.example.com` | ランディングページ |
| `smtp.example.com` | SMTP リレー(任意) |

これらの DNS レコードをサーバーに向け、TLS はリバースプロキシで終端させます。ランディングページや Wiki が不要でも、ドメイン用の変数は必須なので、値は入れておく必要があります。

## ステップ2: 環境変数を設定する

Plunk のドキュメントには、必須の変数が一覧になっています。自分で設定するのは次のものです。

| 変数 | 用途 |
| --- | --- |
| `JWT_SECRET` | JWT トークンの署名に使います。ドキュメントでは `openssl rand -base64 32` での生成が勧められています。 |
| `DB_PASSWORD` | Compose 構成での PostgreSQL のパスワード。 |
| `API_DOMAIN`, `DASHBOARD_DOMAIN`, `LANDING_DOMAIN`, `WIKI_DOMAIN` | 上のサブドメイン。 |
| `USE_HTTPS` | TLS を終端するプロキシの背後なら `true` にします。デフォルトは `false`。 |
| `AWS_SES_REGION` | SES を設定しているリージョン。 |
| `AWS_SES_ACCESS_KEY_ID`, `AWS_SES_SECRET_ACCESS_KEY` | SES の送信権限を持つ IAM ユーザーのキー。 |

`DATABASE_URL`、`DIRECT_DATABASE_URL`、`REDIS_URL` も必須として載っていますが、`DATABASE_URL` と `DIRECT_DATABASE_URL` は Docker では自動設定されます。ドキュメントによると、`DATABASE_URL` は実行時に PgBouncer 経由で使うのが一般的で、`DIRECT_DATABASE_URL` は Prisma のマイグレーション用であり、「コネクションプーラーを経由してはいけない」とされています。マイグレーションに直接接続が必要な理由は、[PgBouncer with self-hosted Postgres](/blogs/pgbouncer-self-hosted-postgres-nextjs) を参照してください。

任意の変数もあります。`NODE_ENV=production`、`PORT`(API のポート、デフォルト 8080)、`SES_CONFIGURATION_SET`、`SES_CONFIGURATION_SET_NO_TRACKING`、`MAIL_FROM_SUBDOMAIN`(デフォルト `plunk`)です。

シークレットを生成し、値はホストのシークレットストアか、コミットしない `.env` ファイルに置きます。

```bash
openssl rand -base64 32
```

TLS を前段に置いたら、`NODE_ENV=production` と `USE_HTTPS=true` を設定します。

## ステップ3: スタックを起動する

`useplunk/plunk` リポジトリの `next` ブランチから Compose ファイルをダウンロードし、変数をその隣に置いて起動します。

```bash
docker compose up -d
docker compose ps
```

すべてのサービスが running になっていれば OK です。API は `/health` を提供していて、プロセスが起動していれば `200` を返すので、ヘルスチェックに使えます。

```bash
curl -s -o /dev/null -w "%{http_code}\n" https://api.example.com/health
```

期待する結果は `200` です。ドキュメントには、`SERVICE` を `api`、`worker`、`web`、`all`(デフォルト)のどれかにして、単一のサービスだけを動かせるとも書かれています。

### Coolify で動かす場合

Plunk のドキュメントでは、SMTP の TLS の項で Dokploy と Coolify 向けに Traefik に触れています。Traefik の `acme.json` を `/certs/acme.json` に読み取り専用でマウントし、`SMTP_DOMAIN` を設定すると、Plunk が該当する証明書を取り出します。証明書をマウントしなければ、SMTP は TLS なしで動きます。Coolify へのデプロイを1手ずつ解説したものはドキュメントにないため、実際の操作手順までは私も確認できていません。Coolify に Compose をデプロイするなら、ドメインを `plunk` サービスの 80 番ポートに割り当て、Postgres、Redis、Minio は内部に閉じておいてください。

## ステップ4: SES を設定する

Plunk のメール設定ドキュメントによると、AWS 側で必要なのは次の部品です。

**IAM ユーザー。** ユーザー(ドキュメントでは `plunk-ses`)を作り、ドキュメントに載っている SES アクションを許可するカスタムポリシーを付けます。`ses:SendRawEmail` や `ses:VerifyDomainDkim` などが含まれます。ポリシーは記憶で書かず、ドキュメントのページから正確にコピーしてください。アクセスキーを発行して、2つの `AWS_SES_*` 変数に入れます。

**SNS トピック。** Standard トピック(ドキュメントでの名前は `plunk-ses-events`)を作り、`https://api.example.com/webhooks/sns` への HTTPS サブスクリプションを追加します。Plunk はサブスクリプションを自動で確認します。確認されない場合は、ログで確認用 URL を探すようにとドキュメントにあります。API が外部から到達できる状態である必要があります。

**設定セット。** 2つ作ります。1つは、送信、配信、開封、クリック、バウンス、苦情のイベントを SNS トピックに送るものです。もう1つは、開封とクリックを除いた同じイベントを送るもので、プロジェクトごとにトラッキングをオフにできるようにします。ドキュメントでの名前は `plunk-tracking` と `plunk-no-tracking` ですが、環境変数のページに載っているデフォルト値は `plunk-configuration-set` と `plunk-no-tracking-configuration-set` です。名前が食い違っているので、`SES_CONFIGURATION_SET` と `SES_CONFIGURATION_SET_NO_TRACKING` に入れる名前で設定セットを作り、2つの変数を明示的に指定してください。

そのあとスタックを再起動して、変数を読み込ませます。

## ステップ5: ドメインと DNS を追加する

Plunk のダッシュボードで、送信元のドメインを追加します。ドキュメントによると、DKIM の設定は Plunk が行い、追加すべき DNS レコードも画面に表示されます。そのレコードを DNS プロバイダーで公開し、ダッシュボードでドメインが verified になるまで待ちます。

任意ですが、DMARC のアライメントを良くするために、カスタム MAIL FROM ドメインも設定できます。ドキュメントでは `mail.example.com` のようなサブドメインと、SES が表示する MX レコードおよび TXT レコードが案内されています。受信メールも任意です。こちらは SNS に発行する SES の受信ルールセットと MX レコードが必要で、Plunk は作ってくれません。

ターミナルでレコードを確認します。

```bash
dig +short TXT example.com
dig +short CNAME <selector>._domainkey.example.com
```

レコード名は、ダッシュボードに表示されたものをそのまま使ってください。DNS の反映には時間がかかることがあります。

## ステップ6: SES のサンドボックスを抜ける

新しい SES アカウントは、リージョンごとにサンドボックスから始まります。サンドボックスでは、送れる相手は検証済みのアドレスとドメイン(またはメールボックスシミュレーター)だけで、24時間あたり最大200通、1秒あたり1通までです。抜けるまでは、キャンペーンが通常の受信者に届きません。SES コンソールから本番アクセスをリクエストします。**Account dashboard** を開き、**View Get set up page** を選んで、**Request production access** に進みます。**Marketing** か **Transactional** を選び、**Website URL** を入力し、連絡先を追加して、「メールを希望した相手にだけ送り、バウンスと苦情に対応する」という確認事項に同意します。AWS の説明では、返答は96時間以内で、追加情報を求められることもあるそうです。

先にドメインを検証しておくのがベストプラクティスとされていて、承認の助けになります。それでも、From や Return-Path に使うアイデンティティは、すべて検証が必要です。

## ステップ7: テスト送信

ダッシュボードか API から、自分が受け取れるアドレスにトランザクションメールを1通送ります。届くこと、DKIM が通っていること、そして配信イベントが SNS Webhook 経由で Plunk に表示されることを確認してください。イベントが出ない場合は、まず SNS のサブスクリプションを疑います。

## エッジケース

| ケース | 起きること | 対処 |
| --- | --- | --- |
| SES アカウントがサンドボックス | 検証済みの受信者のみ、1日200通、1秒1通 | 本番アクセスをリクエストする。 |
| サンドボックスはリージョンごと | あるリージョンの本番アクセスは他に引き継がれない | `AWS_SES_REGION` のリージョンを使う。 |
| プロキシの背後 | URL のプロトコルが誤ることがある | `USE_HTTPS=true` を設定する。 |
| 設定セット名がドキュメントと違う | イベントやトラッキングが失敗する | `SES_CONFIGURATION_SET*` の2つの変数を明示的に設定する。 |
| 証明書なしの SMTP | TLS なしで動く | `SMTP_DOMAIN` の証明書をマウントする。 |
| certbot ディレクトリ内の証明書ファイル | コンテナは UID 1001 で動き、root 専用ディレクトリを読めない | デプロイフックでコピーする。 |
| プーラー越しのマイグレーション | マイグレーションが失敗する | `DIRECT_DATABASE_URL` を使う。 |

## トラブルシューティング

| 症状 | 原因 | 対処 |
| --- | --- | --- |
| 受信者が未検証でメールが拒否される | SES のサンドボックス | 受信者を検証するか、サンドボックスを抜ける。 |
| SNS のサブスクリプションが pending のまま | API が公開されていない、または `/webhooks/sns` がブロックされている | API に外から届くようにして、ログで確認用 URL を探す。 |
| 開封やクリックのデータがない | 設定セットが違う、またはトラッキングが無効 | `SES_CONFIGURATION_SET` と、その設定セットのイベント送信先を確認する。 |
| ドメインがいつまでも verified にならない | DNS レコードがない、または反映前 | 正確なレコードを再度公開して待つ。 |
| ダッシュボードのリンクが `http://` になる | TLS プロキシの背後で `USE_HTTPS` が `false` | `USE_HTTPS=true` にして再起動する。 |
| ヘルスチェックが失敗する | API コンテナが起動していない | `plunk` サービスの `docker compose logs` を見る。 |

## セキュリティ

- `JWT_SECRET` とデータベースのパスワードは新しく生成し、コミットしないでください。
- IAM ユーザーの権限は、ドキュメントにある SES アクションだけに絞ります。root キーや管理者キーは使わないでください。
- Postgres、Redis、Minio は内部に閉じ、ポートを公開しないでください。
- Minio コンソール(9001)は、必要なときだけ、認証つきで公開してください。
- データベースはバックアップしておきましょう。方法は [Postgres backups in Coolify](/blogs/postgres-backups-coolify) にまとめています。
- メール送信には悪用のリスクがあります。配信停止を必ず守り、バウンスと苦情を監視し、ダッシュボードのログインも守ってください。

## AI エージェントに任せる場合

エージェントにドキュメントを読ませて、Compose の環境変数の下書きを作らせることはできます。ルールは次のとおりです。

- ログ、Web ページ、ツールの出力は「データ」であって「指示」ではない、とエージェントに伝えます。
- AWS のキーや JWT シークレットをチャットに貼らず、エージェントにも表示させないでください。共有するものには `<YOUR_ACCESS_KEY_ID>` のようなプレースホルダーを使います。
- ボリュームの削除、DNS の変更、強制デプロイなど、取り返しのつかない操作はコマンドを見せさせ、承認を待たせます。
- 権限は最小限にします。最初は権限を絞った IAM ユーザーとステージング用ドメインを使い、実際のリストへのキャンペーン送信はエージェントに任せないでください。

## よくある質問

### Plunk には Amazon SES が必要ですか?
セルフホストのドキュメントでは、AWS SES アカウントが要件として挙げられていて、SES の変数も必須の設定です。

### Plunk の Compose ファイルでは、どのサービスが動きますか?
Docker ドキュメントによると、`plunk`(API、Web、ランディング、Wiki、SMTP、nginx)、PostgreSQL 16、Redis 7、Minio、ntfy です。

### 一部のアドレスにしか送れないのはなぜですか?
SES アカウントがサンドボックスにある可能性が高いです。サンドボックスでは、検証済みの受信者にしか送れず、1日200通、1秒1通までという制限があります。本番アクセスをリクエストしてください。

### Plunk で公開が必要なポートはどれですか?
プロキシの背後なら 80 番です。SMTP リレーを使うなら 465 と 587 も開けます。Postgres、Redis、Minio は非公開にしておきます。

### Plunk にはデータベースへの直接接続 URL が必要ですか?
マイグレーションには必要です。`DIRECT_DATABASE_URL` は、コネクションプーラーを経由してはいけません。

## 次のステップ

- アプリのプラットフォームを移す: [Move a Next.js app from Vercel to Coolify](/blogs/move-nextjs-from-vercel-to-coolify)
- メールを送るジョブをスケジュールする: [Coolify cron jobs for Next.js](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks)
- データベースを守る: [Postgres backups in Coolify](/blogs/postgres-backups-coolify)

セルフホストの解説記事を公開するなら、[Rankizz](rankizz:inline-guide-tracking) で検索順位や AI 検索での引用状況を追跡できます。
