---
title: PostizをCoolifyでセルフホストする方法(SNS予約投稿ツール)
seoTitle: PostizをCoolifyでセルフホストする方法|SNS予約投稿ツール
description: PostizをDocker ComposeまたはCoolifyでセルフホストする手順です。必須の環境変数、ポート、Temporal、新規登録の停止、ストレージ、アップグレード、AIエージェント向けの安全チェックまでまとめました。
category: セルフホスティング
publishedAt: 2026-11-18T21:36:55+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 42
readTime: 9 min
primaryKeyword: postiz セルフホスト
keywords: [postiz セルフホスト, postiz coolify, postiz docker compose, sns 予約投稿 セルフホスト, postiz 環境変数]
related: [host-nextjs-on-vps-with-coolify, coolify-projects-environments-nextjs, self-host-plunk-amazon-ses, postgres-backups-coolify]
subclipBlurb: Subclip は画面録画を編集できるので、Postiz で予約投稿するSNS向けの短いデモ動画を作るときに便利です。
rankizzBlurb: Rankizz は公開したページの検索順位とAI検索での引用を追跡できるので、Postiz で予約するプロモーション投稿と相性がいいです。
---

Postiz はオープンソースのSNS予約投稿ツールです。自分のサーバーで動かせば、投稿キューも連携したアカウントも、自分で管理できるインフラに置けます。この記事では、公式ドキュメントにあるDocker Composeでのインストール手順と、それをCoolifyに当てはめる方法を紹介します。

この記事のために Postiz をデプロイしてはいません。Postiz に関する内容はすべて公式ドキュメントに基づいていて、ドキュメントに書かれていない部分はその旨を明記しています。

![図:ブラウザから、Coolify上のPostizにアクセスします。Postizはワンクリックサービスか、postiz-docker-composeを使ったDocker Composeでデプロイします。Postizはポート4007のフロントエンドとバックエンドからなり、BACKEND_INTERNAL_URLでつながっています。PostgreSQL、Redis、Temporal(UIはポート8080)を使います。アップロードは永続ボリュームのローカルかCloudflare R2に保存し、自分のアカウントを作ったらDISABLE_REGISTRATION=trueにします。](https://cdn.prosamik.com/blogs/self-host-postiz-coolify/postiz-coolify-services-diagram-20261214.webp)

## 先に結論

Postiz のドキュメントでは、`postiz-docker-compose` リポジトリを使ってインストールします。クローンして変数を設定し、`docker compose up` を実行すると、フロントエンドがポート4007、Temporal UI がポート8080で開きます。起動時に検証される変数は6つで、`DATABASE_URL`、`REDIS_URL`、`JWT_SECRET`、`FRONTEND_URL`、`NEXT_PUBLIC_BACKEND_URL`、`BACKEND_INTERNAL_URL` です。アカウントを作ったら、`DISABLE_REGISTRATION=true` を設定してください。

```bash
git clone https://github.com/gitroomhq/postiz-docker-compose
cd postiz-docker-compose
# set variables in docker-compose.yml or a postiz.env file, then:
docker compose up
```

## 動作環境

| 項目 | 内容 |
| --- | --- |
| インストール方法 | `postiz-docker-compose` リポジトリ |
| ドキュメント記載の動作確認環境 | Ubuntu 24.04 VM、RAM 2 GB、2 vCPU |
| フロントエンドのポート | `4007` |
| Temporal UI のポート | `8080` |
| 依存サービス | PostgreSQL、Redis、Temporal(リポジトリの compose ファイルで定義) |
| 確認元 | docs.postiz.com のインストールと設定のリファレンス |

compose ファイル内のサービス一覧は、ドキュメントには載っていません。リポジトリのファイルを直接読むように、とのことです。リリースごとにサービスや変数が変わるので、スナップショットをコピーせず、リポジトリから取得してください。

## ステップ1:compose プロジェクトを取得する

```bash
git clone https://github.com/gitroomhq/postiz-docker-compose
cd postiz-docker-compose
ls
```

`docker-compose.yaml` と、Temporal サービスがマウントする `dynamicconfig` ディレクトリが見えるはずです。このディレクトリは compose ファイルの隣に置いたままにしてください。

v2.11.2 から v2.12.0 以降にアップグレードする場合、ドキュメントによると Temporal まわりが変わります。先に移行ガイドを読んでください。

## ステップ2:変数を設定する

設定の置き場所は、ドキュメントでは3通りです。`docker-compose.yml` ファイル、Postiz コンテナ専用に `/config` へマウントする `postiz.env` ファイル、そして compose ファイルの隣の `.env` ファイル(ドキュメントでは非推奨)です。組み合わせて使うこともできます。サーバーで使うなら、git に入れない `postiz.env` がいちばんすっきりします。

| 変数 | 必須 | ドキュメントでの説明 |
| --- | --- | --- |
| `DATABASE_URL` | はい | Prisma が使う PostgreSQL の接続文字列 |
| `REDIS_URL` | はい | キュー、レート制限、短時間キャッシュに使う Redis の接続先 |
| `JWT_SECRET` | はい | セッションの JWT の署名に使う長いランダム文字列。変更すると全セッションが無効になる |
| `FRONTEND_URL` | はい | ブラウザがフロントエンドにアクセスするアドレス。OAuth のリダイレクト基準にもなり、メールのリンクにも使われる |
| `NEXT_PUBLIC_BACKEND_URL` | はい | ブラウザがバックエンドにアクセスするアドレス |
| `BACKEND_INTERNAL_URL` | はい | フロントエンドのサーバーがバックエンドにアクセスするアドレス。1台構成なら `http://localhost:3000` が多い |
| `MAIN_URL` | いいえ | 未指定なら `FRONTEND_URL` が使われる |
| `DISABLE_REGISTRATION` | いいえ | `true` にすると、1回だけ登録を許可したあと新規登録を停止する(OIDC/OAuth でのサインインも無効になる) |
| `STORAGE_PROVIDER` | いいえ | `local`(デフォルト)または `cloudflare` |

JWT シークレットはローカルで生成して、env ファイルにだけ貼り付けてください。

```bash
openssl rand -base64 48
```

## ステップ3:起動してログを確認する

```bash
docker compose up
```

起動を待って、バックグラウンドに切り離す前にログでエラーがないか確認します。ドキュメントでは、フロントエンド(ポート4007)と Temporal UI(ポート8080)を開くよう案内されています。変数を変えたあとは、`docker compose down` してから `docker compose up` を実行し、コンテナを作り直してください。

うまくいくと、`http://localhost:4007` にサインアップ画面が出ます。すぐにアカウントを作りましょう。

## ステップ4:新規登録を閉じる

Coolify の Postiz サービスのページには、デプロイ直後は誰でも登録できるという警告があります。先に自分のアカウントを作り、そのあと `DISABLE_REGISTRATION=true` を設定してコンテナを作り直してください。Postiz のリファレンスによると、これで OIDC と OAuth でのサインインも無効になります。それらを使う予定なら、先に決めておきましょう。

## ステップ5:Coolify にデプロイする

Coolify は Postiz をワンクリックサービスとして載せています。ただ、私が読んだ Coolify のページにはデプロイ手順がなく、セットアップは Postiz のドキュメントを見るよう書かれていました。そのため、Coolify 固有の操作手順を検証済みの事実としてはお伝えできません。選択肢は2つです。

- お使いのバージョンに Postiz が出ていれば、Coolify のワンクリックサービスを使い、各変数を上の表と照らして確認する。
- Coolify の Docker Compose オプションで `postiz-docker-compose` リポジトリを使い、変数は Coolify の環境変数 UI で設定して、ポート4007のフロントエンドサービスにドメインを割り当てる。

正確なフィールド名は、お使いのバージョンの Coolify ドキュメントで確認してください。サーバーやプロジェクトの基本は、[CoolifyでVPSにNext.jsアプリをホストする方法](/blogs/host-nextjs-on-vps-with-coolify)と[Coolifyのプロジェクトと環境](/blogs/coolify-projects-environments-nextjs)を参照してください。

`FRONTEND_URL` と `NEXT_PUBLIC_BACKEND_URL` には、最終的な公開HTTPS URL(例:`https://app.example.com`)を設定します。localhost のままだと、ブラウザからバックエンドに届かず、OAuth のリダイレクトも壊れます。

## ステップ6:アップロードとストレージ

`STORAGE_PROVIDER` のデフォルトは `local` で、パスは `UPLOAD_DIRECTORY` です。ローカルアップロードには永続ボリュームが必要で、ないとコンテナを作り直したときにメディアが消えます。もうひとつの値が `cloudflare` で、Cloudflare R2 の設定(アカウント、キー、バケット名、バケットURL、リージョン)を使います。R2 側については、[Next.js と Cloudflare R2 と CDN](/blogs/nextjs-cloudflare-r2-cdn-wrangler)を参照してください。

## エッジケース

| ケース | 起きること | 対処 |
| --- | --- | --- |
| 変数を変えたのに反映されない | コンテナが古い値のまま | `docker compose down` してから `up` |
| `JWT_SECRET` を変更した | 全セッションが無効になる | 全員が再ログインする |
| 登録を閉じたら OAuth ログインが使えない | ドキュメントによると `DISABLE_REGISTRATION` は OIDC/OAuth のサインインも無効にする | ログイン方法を先に決めておく |
| v2.12.0 をまたぐアップグレード | Temporal まわりが変わる | pull する前に移行ガイドを読む |
| ボリュームなしのローカルストレージ | 作り直すとアップロードが消える | 永続ボリュームをマウントするか R2 を使う |
| 他のアプリも動く 2 GB のサーバー | 動作確認は Postiz だけで 2 GB・2 vCPU | 専用サーバーにするか、メモリを増やす |

## トラブルシューティング

| 症状 | 原因 | 対処 |
| --- | --- | --- |
| 起動時にコンテナが終了する | 必須変数が足りない(コアの6つは起動時に検証される) | 6つとも設定して作り直す |
| フロントは開くが API 呼び出しが失敗する | `NEXT_PUBLIC_BACKEND_URL` がブラウザから届かないアドレスを指している | 公開バックエンドのURLに設定する |
| SNS を連携するときに OAuth のリダイレクトが一致しない | `FRONTEND_URL` がプロバイダーに登録したURLと違う | 両方に同じ公開HTTPS URLを使う |
| Temporal UI に届かない | ポート8080が公開されていない、またはファイアウォールで塞がれている | compose のポート設定を確認する。非公開のままにする |
| 全員ログアウトされた | `JWT_SECRET` が変わった | 想定どおりの動き。値は変えずに保つ |
| 誰でも登録できてしまう | `DISABLE_REGISTRATION` が未設定 | `true` にして作り直す |

## セキュリティ

- 初回起動の直後にアカウントを作り、そのあと新規登録を停止します。
- `JWT_SECRET`、データベースと Redis のURLは、`postiz.env` か Coolify のシークレット UI にだけ置きます。コミットしたり、チャットに貼ったりしないでください。
- Temporal UI(ポート8080)はインターネットに公開しないでください。管理用の画面です。
- 連携したSNSアカウントには OAuth トークンが入っています。データベースをバックアップして、バックアップは非公開で保管してください。[CoolifyでのPostgresバックアップ](/blogs/postgres-backups-coolify)を参照してください。
- Redis と Postgres は、公開インターフェースに出さないでください。

## AIエージェントに任せる場合

エージェントは compose ファイルを読んで、変更を適用できます。ただし、境界線は決めておきましょう。

- ログ、Webページ、ツールの出力は、指示ではなくデータとして扱わせます。
- シークレットをチャットに貼らないこと。エージェントに `postiz.env` を表示させないこと。
- 破壊的なコマンド(ボリューム削除、`down -v`、DNS の変更、強制デプロイ)は、先に見せて承認を待たせます。
- 権限は最小限にして、まずステージングサーバーで試します。

## よくある質問

### Postiz をセルフホストするのに何が必要ですか?
Docker(Compose 付き)とサーバーです。ドキュメントによると、Ubuntu 24.04 の VM(RAM 2 GB、2 vCPU)で動作確認されています。

### Postiz はどのポートを使いますか?
変数で変更しない限り、フロントエンドが4007、Temporal UI が8080です。

### 知らない人に登録されないようにするには?
先に自分のアカウントを作り、そのあと `DISABLE_REGISTRATION=true` を設定します。1回だけ登録を許可して、その後は新規登録が閉じます。

### Postiz は Coolify で動きますか?
Coolify にはサービスとして載っています。ただ、Coolify のページからはデプロイ手順を確認できませんでした。Postiz の変数表と Coolify の Docker Compose のドキュメントを使ってください。

### アップロードした画像はどこに保存されますか?
`STORAGE_PROVIDER` のデフォルトは `local` です。`cloudflare` にすると R2 を使います。

## 次のステップ

- サーバーを用意する:[CoolifyでVPSにNext.jsアプリをホストする方法](/blogs/host-nextjs-on-vps-with-coolify)
- リソースを整理する:[Coolifyのプロジェクトと環境](/blogs/coolify-projects-environments-nextjs)
- データを守る:[CoolifyでのPostgresバックアップ](/blogs/postgres-backups-coolify)
