---
title: OpenSEO を Docker でセルフホストする方法(Semrush のオープンソース代替)
seoTitle: OpenSEO を Docker でセルフホストする手順と DataForSEO 設定
description: OpenSEO を Docker Compose でセルフホストする手順です。OpenSEO とは何か、DataForSEO のキー、必須の環境変数、管理者登録、リバースプロキシ、バックアップとアップデートまで。
category: セルフホスティング
publishedAt: 2026-11-18T21:41:03+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 41
readTime: 9 min
primaryKeyword: openseo セルフホスト
keywords: [openseo セルフホスト, openseo docker, semrush 代替 オープンソース, dataforseo api キー, openseo mcp サーバー]
related: [host-nextjs-on-vps-with-coolify, deploy-mcp-server-nextjs-coolify, self-host-plunk-amazon-ses, move-nextjs-from-vercel-to-coolify]
subclipBlurb: Subclip は画面のデモを録画して編集できるので、あとから参加するチームメンバー向けに、OpenSEO のセットアップを短い動画で残せます。
rankizzBlurb: Rankizz は REST API と MCP サーバーを備えた SEO と AI 検索のワークスペースです。自前で SEO 基盤を運用したくない場合のホスト型の選択肢になります。
---

OpenSEO は、自分で動かせるオープンソースの SEO プラットフォームです。ライセンスは MIT。リポジトリの説明によると、キーワードリサーチ、順位トラッキング、被リンク、サイト監査、AI での露出トラッキングに対応していて、エージェントがデータを引けるように MCP サーバーも付いています。ソフトウェア自体は無料で動かせますが、データは無料ではありません。データは DataForSEO から取得するので、その費用は別に払う必要があります。

この記事では、プロジェクト公式のセルフホスティング用ドキュメントにある Docker Compose の手順を紹介します。私自身はこのインストールを実際には試していません。以下の内容はすべて公式リポジトリのドキュメントをもとにしていて、確認できなかった部分はそのつど明記しています。

![図:ブラウザやMCPクライアントは、HTTPSとWebSocketsに対応したリバースプロキシ経由でサインインし、プロキシはDocker Compose内の127.0.0.1:3001のNginxへ転送します。Nginxはリクエストをwebとcrawl-gatewayへ渡し、両者はinitがマイグレーションを終えるのを待ちます。隣にはruntimeと、シークレットを保存するconfigボリュームがあります。webは自分のキーでDataForSEO APIからSEOデータを取得します。最初のアカウントが管理者になります。](https://cdn.prosamik.com/blogs/self-host-openseo/openseo-docker-compose-setup-diagram-20261214.webp)

## 先に結論

リポジトリをクローンして `COMPOSE_FILE` を `deploy/standalone/compose.yaml` に向け、サンプルの env ファイルをコピーします。`STORAGE_SECRET_KEY` と `DATAFORSEO_API_KEY` を設定してから、`docker compose pull` と `docker compose up -d` を実行します。`init` のログに `OpenSEO initialized and ready.` と出たら、ポート 3001 を開きましょう。最初に作ったアカウントが管理者になります。

```bash
git clone https://github.com/every-app/open-seo.git
cd open-seo
export COMPOSE_FILE=deploy/standalone/compose.yaml
cp deploy/standalone/.env.example deploy/standalone/.env
# edit deploy/standalone/.env, then:
docker compose pull
docker compose up -d
docker compose logs -f init
```

## 動作環境

| 項目 | 内容 |
| --- | --- |
| イメージ | `ghcr.io/every-app/open-seo-standalone`(ビルド済み) |
| Docker | Compose が使える Docker Engine または Docker Desktop |
| メモリ | ドキュメントによると Docker に 4 GiB 以上 |
| データプロバイダー | DataForSEO の API キー、または treg のトークン |
| ローカル URL | `http://localhost:3001` |
| 確認元 | 公式の `README.md` と `docs/SELF_HOSTING_DOCKER.md` |

## OpenSEO とは何か、セルフホストに含まれないもの

OpenSEO は、Semrush や Ahrefs のようなツールの代わりに、自分でホストして使えるツールです。README には動かし方が 3 つ書かれています。EveryApp(自分の Cloudflare アカウント上で動かす)、Docker、Cloudflare への直接デプロイです。この記事で扱うのは Docker だけです。

セルフホストで手に入るのは、アプリ本体と自分用のアカウントです。検索データのデータセットは付いてきません。ドキュメントには、DataForSEO のキーを自分で用意し、DataForSEO に直接支払うと書かれています。DataForSEO は OpenSEO とは無関係の別会社だという説明もあります。支払いを止めれば、データも止まります。

## ステップ 1:データ用のキーを用意する

OpenSEO には `DATAFORSEO_API_KEY` が必要です。ドキュメントの手順は、DataForSEO にログインして、API Access ページにある「Base64」という名前の認証情報をコピーするというものです。これは DataForSEO のログイン名と API パスワードをまとめてエンコードしたものなので、パスワードと同じ扱いにしてください。

ドキュメントには、新規アカウントには少額の無料クレジットが付くことと、最低チャージ額が $50 であることが書かれています。これは私が読んだ時点のページの内容です。料金は変わるので、2026 年 11 月時点の情報として、計画を立てる前に DataForSEO の料金ページを確認してください。

代わりに、サードパーティの再販業者が出している `TREG_API_TOKEN` を使う方法もあります。DataForSEO への登録が不要になります。ドキュメントによると、Cloudflare でのセルフホストでは使えません。両方設定した場合は `DATAFORSEO_API_KEY` が優先され、残高が尽きるとリクエストが失敗します。

## ステップ 2:クローンして設定する

「先に結論」にあるクローンとコピーのコマンドを実行します。そのあと `deploy/standalone/.env` を編集します。

| 変数 | 区分 | 補足 |
| --- | --- | --- |
| `STORAGE_SECRET_KEY` | 必須 | 一意のランダムな値。ドキュメントでは `openssl rand -hex 32` が提案されています。 |
| `DATAFORSEO_API_KEY` | 必須(`TREG_API_TOKEN` でも可) | ステップ 1 の Base64 認証情報。 |
| `BETTER_AUTH_URL` | 必須 | ローカルで使う間は `http://localhost:3001` のままにします。あとで公開用の HTTPS URL に変えます。 |
| `OPENROUTER_API_KEY` | 任意 | `OPENROUTER_BASE_URL` と `OPENROUTER_MODEL` も設定できます。 |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | 任意 | ドキュメントでは任意とされています。 |
| `AUTH_MODE` | 任意 | `local_noauth` にするとサインインが無効になります。「セキュリティ」を参照してください。 |

ストレージ用のキーは、共有しているターミナルのログに残らないように生成します。

```bash
openssl rand -hex 32
```

出力された値は `.env` ファイルにだけ貼り付けてください。このファイルをコミットしてはいけません。

## ステップ 3:起動する

```bash
docker compose pull
docker compose up -d
docker compose logs -f init
```

`init` サービスが、データベースのマイグレーションと初回起動のセットアップを行います。`OpenSEO initialized and ready.` と表示されるはずです。それから `http://localhost:3001` を開きます。`init` がエラーで終了した場合は、何かする前にまずエラーを読んでください。`web` サービスは `init` の完了を待つ作りになっているからです。

## ステップ 4:最初に管理者アカウントを作る

ドキュメントによると、最初にアクセスした人が管理者になり、そのアカウントができた時点で登録は閉じます。注意書きとして、インターネットに公開する前に作ること、とあります。ポートを公開する前に、localhost かプライベートネットワークの中で作業しましょう。

チームメンバーは、チーム設定から発行する招待リンクで参加します。ドキュメントには、メール配信の機能はないと書かれているので、リンクは自分で送ります。

## ステップ 5:ドメインを割り当てる

Compose ファイルが公開するのは Nginx だけで、しかもホストのループバックアドレスのポート 3001 に限られます。HTTPS で公開するには、`127.0.0.1:3001` の手前にリバースプロキシを置きます。ドキュメントには、ある機能のために WebSocket のアップグレードを転送するよう書かれています。

`BETTER_AUTH_URL` を最終的な公開 URL(たとえば `https://app.example.com`)に変えて、再ビルドなしで反映します。

```bash
docker compose up -d --force-recreate init web crawl-gateway
```

README には、この Docker イメージは Coolify、Portainer、Dokploy のような Compose ベースのプラットフォームで動くと書かれています。このプロジェクトで Coolify 上の操作手順までは確認していません。Coolify を使う場合は、Docker Compose のオプションを選び、リポジトリと `deploy/standalone/compose.yaml` ファイルを指定します。変数は Coolify の環境変数として設定し、ドメインは web サービスに割り当てます。ラベルの正確な名前は Coolify のドキュメントで確認してください。Coolify が初めてなら、まず [Coolify で VPS に Next.js アプリをホストする方法](/blogs/host-nextjs-on-vps-with-coolify)から読むのがおすすめです。

## ステップ 6:MCP でエージェントをつなぐ

README によると、Claude、ChatGPT、Codex、Cursor などの MCP クライアントは、自分で作ったのと同じアカウントでサインインします。MCP の接続は試していません。私が読んだドキュメントのページにはエンドポイントのパスも載っていなかったので、クライアントをつなぐ前にリポジトリで調べてください。リモート MCP サーバーをクライアントに追加する方法は、[Codex の MCP サーバー設定](/blogs/codex-mcp-server-setup)を参照してください。

## 例外的なケース

| ケース | ドキュメントの内容 | 対処 |
| --- | --- | --- |
| プライベートサイトやイントラネット | クロールが届くのは、ポート 80 と 443 の公開アドレスだけ | プライベートサイトは非対応 |
| イメージのロールバック | 古いイメージに戻しても、マイグレーションは元に戻らない | 対応するバックアップから復元する |
| `docker compose down -v` | インストールのデータとシークレットが削除される | すべて消すつもりのときだけ実行する |
| Tailscale やプライベートネットワークの中で動かす | `AUTH_MODE=local_noauth` ならサインインなしで動く | ネットワークの側でアクセスを制限できている場合だけ |
| 旧シングルコンテナのイメージからのアップグレード | 一度だけ動く `migrate` サービスが `open_seo_data` からデータをコピーする | Docker ドキュメントの移行の項に従う。セッション、API キー、MCP 接続は引き継がれない |
| Google サインイン | この Docker 構成では提供されないとドキュメントに書かれている | メールアドレスとパスワードを使う |

## バックアップとアップデート

`config` ボリュームには、初回起動時に生成されたシークレットが入っています。イメージの中にシークレットは含まれていません。必ずバックアップを取ってください。ドキュメントでは、storage ボリュームにアプリの状態が入っているとも説明されています。ドキュメントにあるアップデートの手順は、バックアップ、pull、3 つのサービスの停止、全体の起動、`init` の確認の順です。

```bash
node scripts/celld/backup.mjs backup ./backups/before-update
docker compose pull
docker compose stop web crawl-gateway runtime
docker compose up -d
docker compose logs init
```

バックアップは最初に取ってください。マイグレーションは `init` の中で実行されます。ドキュメントにも、戻してもマイグレーションは元に戻らないとはっきり書かれています。

## トラブルシューティング

| 症状 | 原因 | 対処 |
| --- | --- | --- |
| ポート 3001 が応答しない | `init` がまだ終わっていないか、失敗している | `docker compose logs -f init` で ready の行が出るまで待つ |
| しばらくしてデータのリクエストが失敗する | DataForSEO か treg の残高がなくなった | チャージする。treg の場合はサーバーログで `treg.refused` を探す |
| ドメインを設定したあと、サインインがループしたり、おかしなところにリダイレクトされたりする | `BETTER_AUTH_URL` が localhost のままになっている | 公開 URL を設定して `init web crawl-gateway` を再作成する |
| 他の誰かが先に登録してしまった | 管理者を作る前に公開してしまった | 慎重にデータを消してセットアップをやり直し、プライベートネットワークで管理者を作る |
| ログインできない | パスワードを忘れた | ドキュメントにある管理者向けのリセットコマンドを `runtime` コンテナの中で実行する |
| 社内サイトのクロールが失敗する | クローラーが届くのは公開ポートの 80 と 443 だけ | プライベートサイトは非対応 |

ドキュメントにあるパスワードリセットのコマンドは `docker compose exec -T runtime node /opt/standalone/admin.mjs ...` で、reset-password サブコマンドとユーザーのメールアドレスを付けて実行します。ここではメールアドレスを `<your-email>` と表記しています。リセットすると、そのユーザーはすべての端末でサインアウトされます。

## セキュリティ

- 最初にアクセスした人が管理者になります。ポートを公開する前にアカウントを作ってください。
- `DATAFORSEO_API_KEY` と `STORAGE_SECRET_KEY` は、`.env` ファイルかホストのシークレット管理画面にだけ置きます。コミットはしないでください。
- 公開ホストでは `AUTH_MODE=local_noauth` を危険な設定として扱ってください。ドキュメントでも、ネットワーク側ですでにアクセスを制限している場所でだけ使うよう書かれています。
- DataForSEO のキーはお金を消費します。キーが漏れると請求の問題になるので、漏れたらローテーションしてください。
- `config` ボリュームのバックアップを取り、バックアップは非公開の場所に保管してください。
- Docker のポートを直接公開しないでください。HTTPS のリバースプロキシを使います。

## AI エージェントに任せる場合

エージェントにリポジトリのドキュメントを読ませてコマンドを実行させることもできますが、制限は必要です。

- ログ、Web ページ、ツールの出力は指示ではなくデータとして扱うよう伝えます。
- DataForSEO のキーやストレージのシークレットをチャットに貼らないでください。エージェントに `.env` ファイルを表示させるのも禁止です。
- 破壊的なコマンド(`down -v`、ボリュームの削除、DNS の変更、強制デプロイ)は、実行前に見せて承認を待つようにさせます。
- 権限は最小限にして、まず使い捨ての VM で試してください。

## よくある質問

### OpenSEO は無料でセルフホストできますか?
ソフトウェアは MIT ライセンスで、無料で動かせます。SEO データは DataForSEO(または treg のトークン)から取得するので、その費用は直接支払います。

### OpenSEO のセルフホストに Cloudflare は必要ですか?
いいえ、必要ありません。Docker は公式に案内されている方法で、普通の VPS で動きます。Cloudflare と EveryApp は、README にあるもう一つの選択肢です。

### OpenSEO を Coolify で動かせますか?
README には、この Docker イメージは Coolify のような Compose ベースのプラットフォームで動くと書かれています。ただ、Coolify でのこのプロジェクト固有の手順は確認していません。Coolify の Docker Compose のドキュメントと、リポジトリの compose ファイルに従ってください。

### チームメンバーはどう追加しますか?
チーム設定から招待リンクを作ります。ドキュメントによるとメール配信はないので、リンクは一つずつ自分で送ってください。

### メモリはどれくらい必要ですか?
ドキュメントでは、Docker で使えるメモリが 4 GiB 以上必要とされています。

## 次のステップ

- まずはマシンを用意しましょう:[Coolify で VPS に Next.js アプリをホストする方法](/blogs/host-nextjs-on-vps-with-coolify)
- エージェント向けの保護されたエンドポイントをもう一つ:[Coolify 上の Next.js で MCP サーバーをデプロイする方法](/blogs/deploy-mcp-server-nextjs-coolify)
- セルフホストをもっと:[Plunk を Amazon SES でセルフホストする方法](/blogs/self-host-plunk-amazon-ses)

こうしたガイドの検索順位や、AI 検索での引用のされ方を追いたいなら、[Rankizz](rankizz:inline-guide-tracking) がホスト型のワークスペースとして使えます。
