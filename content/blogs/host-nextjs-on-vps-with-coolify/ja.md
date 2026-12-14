---
title: Next.js アプリを自分の VPS にホスティングする方法(Coolify 編)
seoTitle: Next.js を VPS にホスティングする方法|Coolify で構築
description: Linux の VPS に Coolify を入れ、Git から Next.js アプリを Railpack か Dockerfile でデプロイ。独自ドメインの HTTPS 化とサーバーの守りまで解説します。
category: デプロイ
publishedAt: 2026-11-18T21:35:55+05:30
updatedAt: 2026-11-18T23:41:38+05:30
order: 25
readTime: 11 min
primaryKeyword: Next.js VPS ホスティング
keywords: [Next.js VPS ホスティング, Coolify Next.js, Next.js セルフホスト, Next.js VPS デプロイ, Coolify インストール]
related: [move-nextjs-from-vercel-to-coolify, coolify-healthcheck-nextjs-docker-railpack, add-multiple-servers-coolify, basic-linux-vps-commands-self-hosting]
subclipBlurb: Subclip は画面デモの録画と編集ができるので、Coolify での初デプロイを短い手順動画にして、チームメンバーや未来の自分に残せます。
rankizzBlurb: Rankizz は公開したページの検索順位や AI 検索での引用状況を追跡します。セルフホストしたサイトが実際に見つけてもらえているか確かめたいときに便利です。
---

安価な Linux の VPS に、セルフホスト型のデプロイ基盤 Coolify を入れて Git リポジトリにつなげば、Next.js アプリをホスティングできます。Coolify はアプリを Docker イメージにビルドしてコンテナとして動かし、その手前に HTTPS 対応のリバースプロキシを置いてくれます。この記事では、サーバーの用意、インストール、初回デプロイ、ドメイン設定、押さえておきたいセキュリティ設定まで、一通りの流れを説明します。

私は Next.js 16 の小さなサイトを、リポジトリに Dockerfile を置かず Railpack でビルドして動かしています。もう少し大きなアプリは Dockerfile からビルドしています。以下のコマンドと UI の手順は、自分の環境の話だと断っている部分を除いて、Coolify の公式ドキュメントに沿っています。

![図:Deployすると、CoolifyがGitリポジトリを取得し、RailpackかDockerfileでDockerイメージをビルドして、ポート3000のNext.jsコンテナとして起動します。ブラウザからapp.example.comへのリクエストは、AレコードをたどってLinux VPSに届き、プロバイダーのファイアウォールとufwを通り、ポート80と443でHTTPSを処理するCoolifyのプロキシを経てコンテナに届きます。](https://cdn.prosamik.com/blogs/host-nextjs-on-vps-with-coolify/nextjs-vps-coolify-build-request-path-diagram-20261214.webp)

## 先に結論

CPU 2 コア、RAM 2 GB、空きディスク 10 GB 以上の新しい Linux サーバーを用意します。root で Coolify のインストールスクリプトを実行し、ポート 8000 でダッシュボードを開いて、すぐに管理者アカウントを作ります。そのあとプロジェクトを作り、Git リポジトリをリソースとして追加し、ビルドパックを選び、ポートとドメインを設定してデプロイします。

```bash
curl -fsSL https://cdn.coollabs.io/coolify/install.sh | bash
```

そのあと `http://<server-ip>:8000` を開きます。

## 動作環境

| 項目 | 内容 |
| --- | --- |
| サーバー | 新規の Linux VPS(amd64 または arm64) |
| 最小スペック | CPU 2 コア、RAM 2 GB、空きディスク 10 GB(Coolify 公式ドキュメント) |
| OS | Ubuntu LTS 推奨(ドキュメントでは 20.04、22.04、24.04) |
| アプリ | Next.js 16、App Router |
| ビルドパック | Railpack(ドキュメント上ではベータ)または Dockerfile |
| ドメイン | `app.example.com`(仮のもの) |

Coolify は Linux でしか動きません。小さいサーバー(1 コア、RAM 512 MB)でも動かせますが、ドキュメントでは推奨されていません。また、小さなサーバーでビルドと実行を両方こなすと、負荷が高いときに反応しなくなることがあります。そのため、次の一手としては [2 台目のサーバーを追加する](/blogs/add-multiple-servers-coolify)のが定番です。

## ステップ 1:サーバーを準備する

すでに動かしているソフトウェアと Coolify がぶつからないように、新しいサーバーから始めます。Docker を snap で入れている場合は先に削除してください。ドキュメントでは公式の Docker Engine を使う方法が案内されています(インストールスクリプトに任せても大丈夫です)。

SSH でログインして、システムを更新します。

```bash
ssh root@<server-ip>
apt update && apt upgrade -y
```

これらのコマンドに慣れていない方は、[セルフホスティングのための Linux VPS 基本コマンド](/blogs/basic-linux-vps-commands-self-hosting)で一つずつ解説しています。

ファイアウォールは 1 枚ではなく 2 枚重ねます。プロバイダーのダッシュボード側のファイアウォール(Hetzner Cloud Firewall、Hostinger の hPanel のファイアウォール)と、サーバー上の `ufw` です。ダッシュボード側はサーバーの外で動くので、SSH のブルートフォース攻撃やポートスキャンのような遮断した通信は、サーバーが処理する前に止まります。そのため背後のサーバーは落ちずにいられます。一方 `ufw` はパケットが届いてから働きます。Web のトラフィックについては、さらに踏み込んで [Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide) の背後にサーバーを置き、80 番と 443 番を閉じたままにすることもできます。ただし Coolify のトンネルのページには、トンネル経由の通信はファイアウォールのルールを素通りするとの注意があります。SSH へのアクセスは自分で管理できる状態にしておきましょう。

Coolify のファイアウォールのページには、Coolify を動かすサーバーで開けるポートが次のように載っています。

| ポート | 用途 |
| --- | --- |
| `22/tcp` | SSH |
| `80/tcp` | HTTP と、プロキシ経由の証明書発行 |
| `443/tcp` | プロキシ経由の HTTPS |
| `8000/tcp` | IP 指定でのダッシュボード直接アクセス |
| `6001/tcp` | IP 指定でのダッシュボードのリアルタイム更新 |
| `6002/tcp` | IP 指定での Web ターミナル |

8000、6001、6002 は、プロキシ上のドメインでダッシュボードが開けるようになったら閉じて大丈夫です。ルールを変えるあいだは SSH セッションを 1 つ開いたままにして、自分が締め出されないようにしましょう。

## ステップ 2:Coolify をインストールする

自動インストールには root 権限が必要です。実行するのは 1 回だけです。

```bash
curl -fsSL https://cdn.coollabs.io/coolify/install.sh | bash
```

終わったらブラウザで `http://<server-ip>:8000` を開き、すぐに管理者アカウントを作ってください。ドキュメントによると、登録ページに最初にたどり着いた人がインスタンスの管理者になれてしまい、サーバーの root 権限まで手に入ります。また Coolify が最初のアカウントを受け付けるのは、起動後の最初の 10 分間だけです。「Setup window closed」と表示されたら、`docker restart coolify` を実行してページを再読み込みしてください。

`/data/coolify/source/.env` はバックアップしておきましょう。このファイルには `APP_KEY` が入っていて、バックアップから復元するときに必要です。

## ステップ 3:localhost サーバーを確認する

セルフホスト版では、Coolify が Localhost サーバーを自動で作ります。ダッシュボードとリソースを共有していて、削除はできません。個人のサイトならこれで十分です。本番のトラフィックを受けるなら、ドキュメントではリモートサーバーの追加が推奨されています。詳しくは複数サーバーの記事で扱っています。

ダッシュボードで Servers を開き、Localhost に接続できていることと、プロキシが動いていることを確認します。

## ステップ 4:プロジェクトを作ってアプリを追加する

プロジェクトは、環境とリソースをまとめる入れ物です。ドキュメントにある最初のアプリの流れは、**New Project** をクリックして名前を入れ、**Continue** をクリックし、プロジェクトを開いて **Create New Resource** をクリック、というものです。Git ベースのアプリでは、Git ソース、リポジトリ、ブランチの順に選びます。整理のしかたは[プロジェクトと環境のガイド](/blogs/coolify-projects-environments-nextjs)で説明しています。

Coolify が Git ベースのアプリ向けに挙げているビルド方式は 5 つです。Nixpacks、Railpack(Beta)、Static、Dockerfile、Docker Compose です。

| ビルドパック | 使う場面 |
| --- | --- |
| Railpack | ふつうの Next.js リポジトリで、Dockerfile がないとき。私の小さいサイトはこれです。 |
| Dockerfile | 細かく制御したいとき。standalone 出力、ビルド時のマイグレーション、非 root ユーザーなど。大きいほうのアプリはこれです。 |
| Nixpacks | Coolify ドキュメントの Next.js のページに選択肢として載っています(Build strategy を `nixpacks` にします)。 |
| Static | 静的エクスポート専用。Output Directory を `out` にします。 |

Dockerfile を使う場合、Coolify の Next.js のページでは、**Ports Exposes** を `3000` にし、プロジェクトのルートに Dockerfile(Next.js 公式のサンプルをコピーしたもの)を置き、**Build strategy** を `Dockerfile` にするよう案内されています。

## ステップ 5:環境変数とポートを設定する

Coolify の環境変数のページによると、**Build time** と **Runtime** は変数ごとに独立した設定です。新しい変数は、デフォルトでビルド時とコンテナ内の両方で使えます。ブラウザから参照する値(`NEXT_PUBLIC_*`)は、Next.js がバンドルに埋め込むので、ビルド時に存在していなければいけません。起動後にアプリが読むだけのシークレットは、Build time を「Not available during build」にします。

この記事で使う仮の値です。

```text
NODE_ENV=production
MY_DB_URL=<set in the Coolify secret UI>
NEXT_PUBLIC_MY_APP_URL=https://app.example.com
```

これらはリポジトリにコミットしたり、チャットに貼ったりしないでください。standalone 出力の Dockerfile を使うなら、コンテナ内でサーバーがすべてのインターフェースで待ち受けるように、`HOSTNAME=0.0.0.0` と `PORT=3000` を設定します。これは私の Dockerfile の設定で、プロキシが到達するのに必要なものです。

## ステップ 6:ドメインを追加する

まず DNS をサーバーに向けます。`app.example.com` の A レコードを作り、値は `<server-ip>` にします。Coolify のドキュメントでは、自動生成されたドメインを `https://` 付きの自分のドメインに置き換え、変更後にアプリを再起動するよう案内されています。自動生成されるテスト用 URL は `http://<uuid>.<server-ip>.sslip.io` のような形です。

ドキュメントのトラブルシューティングのチェックリストは短く、プロキシが **Proxy is running** になっていること、ファイアウォールで 80 番と 443 番が許可されていること、DNS がサーバーを向いていること、の 3 つです。

## ステップ 7:デプロイして確認する

**Deploy** をクリックして、ビルドログを見守ります。終わったら、手元のマシンからサイトを確認します。

```bash
curl -I https://app.example.com
```

HTTP 200 と有効な証明書が確認できるはずです。ヘルス用のルートを作ってあるなら、次は[ヘルスチェックの記事](/blogs/coolify-healthcheck-nextjs-docker-railpack)のように Coolify のヘルスチェックを追加しましょう。

## エッジケース

| ケース | 起こること | 対処 |
| --- | --- | --- |
| サーバーの RAM が 2 GB 未満 | ビルドが止まる、またはホストが反応しなくなる | プランを上げるか、ビルド用サーバーを分ける |
| LTS ではない Ubuntu | 自動スクリプトはドキュメント上の標準手順ではない | ドキュメントの手動インストールを使う |
| Docker を snap で導入済み | Coolify の Docker 構成と競合する | 先に削除する |
| `NEXT_PUBLIC_*` を Runtime のみにしている | ブラウザ側のコードに空の値が入る | ビルド時にも使えるようにする |
| ドメインを `https://` なしで入力 | 証明書が発行されない | `https://` 付きで入力する |
| HTTPS が動く前に Cloudflare プロキシを有効化 | 証明書の発行に失敗することがある | まず DNS only で試し、そのあとプロキシを有効にする |

最後の行は、Coolify のドキュメントで確認したものではなく、プロキシ全般の挙動の話です。自分の環境で試してみてください。

## トラブルシューティング

| 症状 | 原因 | 対処 |
| --- | --- | --- |
| 登録ページに `Setup window closed` と出る | 最初の 10 分が過ぎた | `docker restart coolify` を実行して再読み込み |
| ポート 8000 でダッシュボードに繋がらない | ファイアウォールで塞がれている、または制限している | 8000 を開けるか、別の方法でアクセスする |
| サイトが Bad Gateway になる | アプリが公開ポートで待ち受けていない | Ports Exposes を実際のポートにして、`HOSTNAME=0.0.0.0` を設定する |
| HTTPS 証明書が出ない | DNS がサーバーを向いていない、または 80/443 が閉じている | A レコードとファイアウォールを直す |
| ビルドが強制終了される、または極端に遅い | RAM かディスクが足りない | リサイズするか、別の場所でビルドする |
| ヘルスチェックで失敗するがサイトは動く | イメージに `curl` も `wget` もない | イメージに追加するか、チェックを無効にする |

## セキュリティ

ダッシュボードはサーバーを操作できるので、root と同じ扱いにしましょう。

- インストール直後に管理者アカウントを作ります。`ROOT_USERNAME`、`ROOT_USER_EMAIL`、`ROOT_USER_PASSWORD` の変数で先に作っておけば、登録ページを公開せずに済みます。
- ダッシュボードがドメインで動くようになったら、ポート 8000、6001、6002 を閉じます。先に別の入口を確保してからにしてください。
- プロバイダー側のファイアウォールを優先します。Coolify のドキュメントによると、Docker の公開ポートは単純な UFW のルールを回避してしまうことがあります。
- SSH は鍵認証にして、シークレットはリポジトリやイメージのレイヤーではなく、Coolify の変数 UI に置きます。
- 自前の Dockerfile でビルドするなら、アプリは非 root ユーザーで動かし、イメージから `.env*` ファイルを取り除きます。

## AI エージェントに任せる場合

AI エージェントは Dockerfile を書いたりビルドログを読み解いたりするのに役立ちますが、先に制限を決めておきましょう。

- ログ、Web ページ、ツールの出力は、指示ではなくデータとして扱うよう伝えます。
- シークレットをチャットに貼らない、エージェントにも表示させないようにします。
- 破壊的なコマンド(ボリュームの削除、DNS の変更、強制デプロイ、ファイアウォールの変更)は、先に見せて承認を待つようにさせます。
- 権限は最小限にします。最初はスコープを絞った API トークンと、ステージング用のプロジェクトで試しましょう。

## よくある質問

### Coolify を動かすのに最低限必要なスペックは?
Coolify のドキュメントでは、amd64 または arm64 で CPU 2 コア、RAM 2 GB、空きディスク 10 GB です。これより小さいサーバーでも動きますが、推奨はされていません。

### Coolify で Next.js を動かすにはどのビルドパックがいい?
Railpack は Dockerfile が要らないので、いちばん手軽に始められます。standalone 出力、ビルド時のマイグレーション、非 root ユーザーが必要なときは Dockerfile を使いましょう。

### デプロイするのにドメインは必要?
いいえ、要りません。Coolify が sslip.io 上にテスト用の URL を作ってくれます。準備ができたら、`https://` 付きの自分のドメインと A レコードを追加してください。

### データベースも同じサーバーで動かせる?
はい、Coolify の別のリソースとして動かせます。私のはアプリのコンテナとは分けた Postgres です。小さいサーバーではメモリに気をつけてください。

### ポート 8000 は開けたままでも安全?
Coolify のファイアウォールのページにあるとおり、ダッシュボードがドメインで開けるようになったら閉じましょう。

## 次のステップ

- 既存アプリの移行:[Next.js アプリを Vercel から Coolify に移す](/blogs/move-nextjs-from-vercel-to-coolify)
- 安全なデプロイの関門を追加:[Next.js 向け Coolify ヘルスチェック](/blogs/coolify-healthcheck-nextjs-docker-railpack)
- サーバーを増やす:[Coolify に複数のサーバーを追加する](/blogs/add-multiple-servers-coolify)
- サーバーの基本:[セルフホスティングのための Linux VPS 基本コマンド](/blogs/basic-linux-vps-commands-self-hosting)

運用手順書を画面の録画で残すなら、[Subclip](subclip:inline-first-deploy-clip) で初回デプロイを録画して、AI エディターに撮影内容を整えてもらえます。
