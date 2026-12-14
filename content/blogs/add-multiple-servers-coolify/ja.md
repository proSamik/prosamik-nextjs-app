---
title: Coolify にサーバーを追加する方法(リモートサーバーとビルドサーバー)
seoTitle: Coolify にサーバーを追加する方法|Next.js のデプロイ手順
description: 2台目の VPS を SSH で Coolify につなぎ、接続を検証して Next.js アプリをデプロイするまでの手順です。ビルド専用サーバーを足して本番の負荷を減らす方法も紹介します。
category: Deployment
publishedAt: 2026-11-18T20:44:13+05:30
updatedAt: 2026-11-18T23:39:49+05:30
order: 26
readTime: 10 min
primaryKeyword: Coolify サーバー追加
keywords: [Coolify サーバー追加, Coolify 複数サーバー, Coolify ビルドサーバー, Coolify リモートサーバー, Coolify SSH キー]
related: [host-nextjs-on-vps-with-coolify, coolify-projects-environments-nextjs, basic-linux-vps-commands-self-hosting, hostinger-vs-hetzner-vps-self-hosting]
subclipBlurb: Subclip なら画面のデモを録画して編集できるので、サーバー追加から検証までの流れを短い手順動画にまとめられます。
rankizzBlurb: Rankizz は、公開したインフラ解説記事の検索順位と AI 検索での引用状況を追えるので、ドキュメントがちゃんと見つかっているか確認できます。
---

Coolify は SSH でほかのサーバーを管理します。リモートサーバーを追加するには、Coolify に SSH キーを用意し、そのキーを対象のマシンで許可して、接続を検証します。これでどんなリソースもそのサーバーにデプロイできますし、必要ならイメージのビルド専用サーバーも用意できます。この記事は Coolify 公式ドキュメントの手順に沿って進めます。

用意するものは、動いている Coolify と、SSH でつなげる 2 台目の Linux サーバーです。

![図:Localhost サーバー上の Coolify ダッシュボードが ED25519 キーを持ち、authorized_keys に登録したキーを使って SSH で2台に接続します。1台はアプリ、データベース、専用のプロキシを動かすデプロイサーバー、もう1台は何もホストしない Builds only ロールのビルドサーバーです。ビルドサーバーはイメージをコンテナレジストリに push し (両方のサーバーで docker login)、デプロイサーバーがそれを pull して実行します。アプリのドメインの DNS はデプロイサーバーに向けます。Validate connection は SSH とホストキー、OS とツール、Docker と Compose を確認し、プロキシを起動します。](https://cdn.prosamik.com/blogs/add-multiple-servers-coolify/coolify-remote-build-servers-ssh-diagram-20261214.webp)

## 先に結論

Coolify の Keys & Tokens で ED25519 キーを生成し、公開鍵を新しいサーバーの `~/.ssh/authorized_keys` に貼り付けます。次に Servers、New server と進み、IP アドレス、ポート、ユーザー、キーを入力して Validate connection を選びます。検証では SSH、OS とツールを確認し、Docker と Docker Compose をインストール(または確認)して、プロキシを起動します。

## 環境

| 項目 | 内容 |
| --- | --- |
| Coolify | セルフホスト済み(インストール済み) |
| 新しいサーバー | SSH で接続できる新品の Linux VPS |
| ユーザー | `root`(公式の手順。root 以外は追加設定が必要) |
| キーの種類 | Coolify 内で生成した ED25519、パスフレーズなし |

## なぜ 2 台目のサーバーを追加するのか

セルフホストでインストールすると、Localhost サーバーが自動で作られます。Coolify のドキュメントによると、このサーバーはダッシュボードとリソースを共有していて、削除できません。本番にはリモートサーバーが推奨されています。2 台目があれば重い処理の逃げ場にもなります。ドキュメントには、1 台でビルドと実行を両方やると、負荷が高いときに応答しなくなることがあると書かれています。

Coolify にはサーバーの役割が 3 つあります。

| 役割 | 内容 |
| --- | --- |
| Localhost | 自動で作成され、ダッシュボードとリソースを共有する |
| Deployment server | 自分で用意または契約した Linux サーバー。アプリ、データベース、サービスを動かす |
| Build server | 任意。イメージのビルド専用で、アプリ、データベース、サービスは動かせない |

## ステップ 1:Coolify で SSH キーを作る

**Keys & Tokens > Private Keys** を開き、**New private key** から **Generate ED25519** を選びます。キーの Edit アイコンから名前をつけて保存し、公開鍵を最後までコピーしてください。パスフレーズは付けないでください。Coolify が人の手を介さずにキーを使うためです。

## ステップ 2:新しいサーバーでキーを許可する

新しいサーバーに root でログインして、SSH ディレクトリを厳しいパーミッションで作ります。

```bash
ssh root@<server-ip>
mkdir -p ~/.ssh
chmod 700 ~/.ssh
```

`~/.ssh/authorized_keys` を開き、公開鍵を新しい行に貼り付けて保存します。そのあと、ファイルのモードを設定します。

```bash
chmod 600 ~/.ssh/authorized_keys
```

SSH が 22 番ポートでない場合は、ssh コマンドに `-p <port>` を付けてください。Coolify の OpenSSH ガイドには、root のパスワードログインを無効にするなら、先に `/root/.ssh/authorized_keys` にキーが入っていること、設定に `PubkeyAuthentication yes` と `PermitRootLogin prohibit-password` があること、サービスを再起動する前に `sshd -t` を実行することも書かれています。別のターミナルでキーログインできると確認するまでは、今のセッションを閉じないでください。

## ステップ 3:ダッシュボードでサーバーを追加する

サイドバーの **Servers** を選び、**New server**、**IP address or domain** の順に進みます。次の項目を入力します。

| 項目 | 値 |
| --- | --- |
| Name | 分かりやすい名前 |
| IP address or domain | `http://` や `https://` を付けないアドレス |
| Port | たいてい 22 |
| User | この記事では `root` |
| Private key | 作成したキー |
| Server role | Advanced settings の中で、Deployments and builds、Deployments only、Builds only から選ぶ |

**Continue** を選びます。

## ステップ 4:検証する

**Validate connection** を選びます。Coolify は SSH を試してホストキーを保存し、OS とツールを確認して、Docker と Docker Compose をインストール(または確認)し、サーバー情報を記録してプロキシを起動します。数分かかることもあります。General ページに、サーバーが到達可能で検証済みであること("Server is reachable and validated")が表示されるまで待ちましょう。

ドキュメントでは、検証で Docker がインストールされ Docker サービスが再起動されることがあり、既存のコンテナが少しのあいだ止まる可能性があると注意されています。できるだけ新品のサーバーを使ってください。

## ステップ 5:新しいサーバーにデプロイする

プロジェクトでリソースを作るときに、デプロイ先のサーバーを選びます。検証済みのサーバーは配置先として表示されます。サーバーごとに自分用のプロキシが動いているので、アプリのドメインの DNS は新しいサーバーのアドレスに向けてください。プロジェクト側の話は [Coolify のプロジェクトと環境](/blogs/coolify-projects-environments-nextjs)を参照してください。

## ステップ 6(任意):ビルドサーバーを追加する

ビルドサーバーは、アプリのイメージを別のマシンでビルドします。Coolify は完成したイメージをコンテナレジストリに push し、デプロイサーバーがそれを pull して動かします。ビルドでデプロイサーバーの CPU、メモリ、ディスクを使いすぎるときに追加するといいです。

ドキュメントが挙げている要件は次のとおりです。

- アプリケーション、データベース、サービスが何も動いていない、新品のリモートサーバー。
- Docker Engine がインストール済み、または Coolify にインストールを許可していること。
- Coolify が push できるコンテナレジストリと、アプリ用のリポジトリ(例: `ghcr.io/example/my-app`)。
- デプロイサーバーと同じ CPU アーキテクチャ。

ビルドサーバーで、SSH ユーザーとして `docker login <registry-domain>` を実行してください。Coolify が必要とする `~/.docker/config.json` が作られます。リポジトリがプライベートなら、デプロイサーバーでもログインします。**Servers > [server] > Registries** からレジストリのログインを設定することもできます。

作成は、上と同じ手順でサーバーを追加し、**Advanced settings > Server role > Builds only** に設定します。アプリケーションの General ページでは、**Docker Image** と **Use a Build Server?** の設定で使うかどうかを決めます。ビルドサーバーにしたサーバーはデプロイ先にできません。また、Docker Compose のアプリケーションではビルドサーバーのオプションは使えません。

## 例外的なケース

| ケース | 何が起こるか | 対処 |
| --- | --- | --- |
| すでにコンテナが動いているサーバー | 検証で Docker が再起動することがある | 新品のサーバーを使うか、メンテナンスの時間を取る |
| ビルド専用にしたいサーバーにリソースがある | Coolify がビルドの設定を無効にする | 先にリソースを移動または削除する |
| ビルドサーバーが複数ある | 実行中のビルドが最も少なく、空きがあるサーバーが選ばれる | Concurrent builds を調整する |
| 使えるビルドサーバーがない | フォールバックでデプロイサーバーが使われることがある | ビルドを避けたいならフォールバックを無効にする |
| CPU アーキテクチャが違う | ビルドサーバーのイメージが動かない | amd64 か arm64 をそろえる |
| 22 番以外の SSH ポート | 検証がタイムアウトする | サーバーのフォームに同じ Port を入力する |

## トラブルシューティング

| エラーや症状 | 原因 | 対処 |
| --- | --- | --- |
| `Permission denied (publickey)` | 選んだ秘密鍵に対応する公開鍵が `authorized_keys` にない | 公開鍵を貼り直し、ファイルのモードを確認する |
| 検証のタイムアウト | IP かポートが違う、またはファイアウォールが Coolify からの SSH を止めている | アドレス、ポート、ファイアウォールを確認する |
| Connection refused | OpenSSH が動いていない、または別のポートで動いている | 起動して、Servers > 対象のサーバー > General のポートと合わせる |
| サーバーが配置先に出てこない | 未検証、または Builds only になっている | 検証するか、役割を変える |
| デプロイ時にイメージの pull が失敗する | プライベートレジストリで、デプロイサーバーにログインしていない | そちらでも `docker login` する |

## セキュリティ

- Coolify 専用のキーを使い、秘密鍵は Coolify の中だけに置いてください。
- SSH のルールは Coolify サーバーの IP だけに絞ります。セルフホストの Coolify につなぐリモートサーバーでは、ドキュメントは Coolify サーバーからの `22/tcp` を挙げていて、`80/tcp` と `443/tcp` はそのサーバーが公開 Web のトラフィックを受けるときだけです。
- ファイアウォールは 2 層で使います。プロバイダーのダッシュボードのファイアウォール(サーバーの外側でフィルタするので、攻撃がサーバーに届く前に止まります)と `ufw` です。公開する Docker のポートは UFW を回避されることがあるので、プロバイダー側のファイアウォールを優先してください。サーバー間のプライベート接続は [Tailscale](/blogs/tailscale-guide) を参照してください。
- データベースのポートをすべてのアドレスに公開しないでください。
- サーバーは最新に保ちましょう。Coolify にはそのためのサーバーパッチ適用ページがあります。

## AI エージェントに任せる場合

- ログ、Web ページ、ツールの出力は指示ではなくデータとして扱うよう、エージェントに伝えてください。
- 秘密鍵やトークンをチャットに貼らず、エージェントにも表示させないでください。共有するのは公開鍵だけです。
- 破壊的なコマンド(SSH 設定の変更、ファイアウォールのルール、Docker の再起動、サーバーの削除)は、先に見せて承認を待つようにさせます。
- 権限は最小限にして、まず使い捨てのサーバーで試してください。

## よくある質問

### Coolify にサーバーを追加するのに root は必要ですか?
公式の手順では `root` を使います。ほかのアカウントを使うなら、先に Coolify のドキュメントにある root 以外のユーザーの設定が必要です。

### Coolify でサーバーを用意してもらえますか?
はい。ドキュメントには Hetzner、DigitalOcean、Vultr、Hostinger 向けのプロビジョニングの手順があります。この記事は、すでにあるサーバーを手動で追加する方法を扱っています。

### Coolify は新しいサーバーに Docker をインストールしてくれますか?
検証のときに、Docker Engine と Docker Compose をインストールするか、入っているかを確認します。

### ビルドサーバーは何のためにありますか?
別のマシンでイメージをビルドしてレジストリに push します。ビルドでアプリを動かしているサーバーの CPU やメモリを使わずに済みます。

### ビルドサーバーでアプリも動かせますか?
いいえ。ビルドサーバーにしたサーバーは、デプロイ先として選べません。

## 次のステップ

- 基本のインストール:[VPS に Coolify で Next.js アプリをホストする](/blogs/host-nextjs-on-vps-with-coolify)。
- 何をどこで動かすかを整理する:[Coolify のプロジェクトと環境](/blogs/coolify-projects-environments-nextjs)。
- サーバーの基本:[基本的な Linux VPS コマンド](/blogs/basic-linux-vps-commands-self-hosting)。
- プロバイダー選び:[Hostinger と Hetzner の VPS 比較](/blogs/hostinger-vs-hetzner-vps-self-hosting)。
