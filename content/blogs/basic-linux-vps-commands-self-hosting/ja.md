---
title: セルフホスティング向け Linux VPS 入門:基本コマンド、htop、Docker 掃除の cron
seoTitle: Linux VPS 基本コマンド入門|htop と Docker 掃除 cron
description: Coolify や Docker で使う Linux VPS の基本コマンドを解説します。SSH、アップデート、htop、ディスク確認、ログ、ufw、Docker のイメージとビルドキャッシュを掃除する cron まで。
category: デプロイ
publishedAt: 2026-11-18T20:45:43+05:30
updatedAt: 2026-11-18T23:40:12+05:30
order: 28
readTime: 13 min
primaryKeyword: linux vps 基本コマンド
keywords: [linux vps 基本コマンド, htop 使い方, docker prune cron, docker ビルドキャッシュ 削除, vps コマンド 開発者, セルフホスティング linux, ssh コマンド, docker コマンド vps]
related: [host-nextjs-on-vps-with-coolify, add-multiple-servers-coolify, hostinger-vs-hetzner-vps-self-hosting, move-nextjs-from-vercel-to-coolify, macos-terminal-commands-for-developers, windows-powershell-commands-for-developers]
subclipBlurb: Subclip は画面デモを録画して編集できるので、ターミナルの操作を短い手順動画にしてチームに共有できます。
rankizzBlurb: Rankizz は公開したガイドの検索順位と AI 検索での引用を追跡できます。サーバー関連のハウツー記事がちゃんと見つかっているか確認したいときに便利です。
---

VPS は SSH で操作する自分専用の Linux サーバーです。Next.js アプリをセルフホストするなら、必要なコマンドは 20 個ほどで足ります。この記事では、ログイン、アップデート、リソース確認、ログ確認、Docker の確認、ファイアウォール設定を、実際に使う順に並べました。リアルタイムのプロセス一覧を読むための `htop` と、古い Docker イメージやビルドキャッシュを定期的に削除してディスクを埋めない cron ジョブも扱います。Coolify や素の Docker でデプロイしていて、サーバー管理は初めてという開発者向けです。

この記事は Linux サーバー向けです。手元のパソコンが macOS や Windows の場合は、[開発者向け macOS ターミナルコマンド](/blogs/macos-terminal-commands-for-developers)と[開発者向け Windows PowerShell コマンド](/blogs/windows-powershell-commands-for-developers)をどうぞ。

ここに書いたコマンドは、Coolify でホストしている自分の Next.js アプリのサーバーで使っているものです。ファイアウォールと Docker まわりの内容は、Ubuntu と Docker の公式ドキュメント、Coolify のファイアウォールのページを参考にしています。

![図:Linux VPS のコマンドを使う順に並べています。1. ssh root@<server-ip> でログイン。2. apt update と apt upgrade -y で更新。3. df -h、free -h、htop でリソース確認。4. docker ps、docker logs、docker system df で Docker を確認。5. ufw allow 22 と ufw enable に加えてプロバイダーのファイアウォールを使います (公開ポートは ufw をすり抜けるため)。6. image と builder の prune を until=168h と flock -n で回す週1回のクリーンアップ cron。赤い枠は、データベースのデータが入っていることがあるのでボリュームは絶対に prune しないよう警告し、灰色の枠は Coolify 組み込みのクリーンアップ (毎日、ディスク 80% のしきい値、ボリュームは既定でオフ) を示しています。](https://cdn.prosamik.com/blogs/basic-linux-vps-commands-self-hosting/linux-vps-commands-docker-cleanup-diagram-20261214.webp)

## 先に結論

`ssh root@<server-ip>` でログインして、`apt update && apt upgrade -y` で更新します。空き容量は `df -h`、メモリは `free -h` で確認し、プロセスは `htop` で見ます。コンテナは `docker ps` で一覧にして、ログは `docker logs` で読みます。ポートは `ufw` で必要なものだけ開けますが、Docker が公開したポートは ufw をすり抜けることがあるので注意してください。`docker image prune` とビルドキャッシュの prune は cron で定期実行します。ただし、ボリュームを無差別に prune するのは絶対にやめましょう。

## 動作環境

| 項目 | 内容 |
| --- | --- |
| OS | Ubuntu LTS(Debian 系のコマンド) |
| アクセス方法 | 鍵認証の SSH |
| ツール | Docker Engine(Coolify がインストール) |
| プレースホルダー | `<server-ip>`、`<container-name>`、`my-app` |

パッケージ関連のコマンドはディストリビューションによって違います。Coolify は Debian 系、Red Hat 系、SUSE 系、Arch、Alpine に対応していますが、ここでは `apt` を使った例で説明します。

## 1. SSH でログインする

```bash
ssh root@<server-ip>
```

SSH が別のポートで待ち受けている場合は、`-p <port>` を付けてください。ログインは鍵認証がおすすめです。Coolify のドキュメントでは、`/etc/ssh/sshd_config` に `PubkeyAuthentication yes` と `PermitRootLogin prohibit-password` を設定し、`sshd -t` で検証します。さらに、2 つ目のターミナルで新しい設定でログインできると確認するまで、元のセッションは閉じないよう案内されています。

ファイルをサーバーに送ったり、手元に取ってきたりするには次のようにします。

```bash
scp ./file.txt root@<server-ip>:/root/
scp root@<server-ip>:/root/file.txt ./
```

## 2. システムを更新する

```bash
apt update
apt upgrade -y
```

`apt update` はパッケージ一覧を更新し、`apt upgrade` は新しいバージョンをインストールします。カーネルが更新されたら再起動しましょう。

```bash
reboot
```

再起動すると SSH のセッションは切れます。1 分ほど待ってから、もう一度ログインしてください。

## 3. サーバーの状態を確認する

| コマンド | わかること |
| --- | --- |
| `uptime` | 負荷と稼働時間 |
| `df -h` | マウントごとのディスク容量(読みやすい単位) |
| `free -h` | メモリとスワップ |
| `top` | リアルタイムのプロセス一覧(`q` で終了)。下の `htop` もおすすめ |
| `du -sh /var/lib/docker` | Docker のデータが使っている容量 |

```bash
df -h
free -h
```

`/` に空き容量があり、メモリにも余裕があれば大丈夫です。Coolify の最小要件は RAM 2 GB、ディスク空き 10 GB です。ディスクがいっぱいになると、ビルドやデータベースがわかりにくい形で失敗します。何か調子が悪いときは、まず `df -h` を見てください。

## 4. htop:CPU とメモリを食っているものを見つける

`top` はどの環境にも入っていますが、`htop` のほうがずっと読みやすいです。別パッケージなので、先にインストールします。

```bash
apt install -y htop
htop
```

画面の上部には、CPU コアごとのバー、メモリのバー、スワップのバー、タスク数、ロードアベレージ、稼働時間が出ます。その下がプロセスの表です。各列は次のように読みます。

| 列 | 意味 |
| --- | --- |
| PID | プロセス ID。`kill` に渡す番号です |
| USER | 実行しているユーザー |
| CPU% | 1 コアに対する使用率。マルチスレッドなら 100 を超えることもあります |
| MEM% | 物理メモリに対する使用率 |
| RES | プロセスが実際に持っている常駐メモリ |
| TIME+ | 使った CPU 時間の合計 |
| Command | プロセスのコマンドライン |

htop 内で使えるキーは、画面下のフッターとマニュアルに載っているものです。

| キー | 動作 |
| --- | --- |
| `F6` または `<` `>` | ソートする列を選ぶ(MEM% や CPU% など) |
| `F4` または `\` | 文字列でリストを絞り込む |
| `F3` または `/` | プロセスを検索する |
| `F5` または `t` | ツリー表示の切り替え(親子関係がわかります) |
| `u` | 指定したユーザーのプロセスだけ表示 |
| `F9` または `k` | 選んだプロセスにシグナルを送る(デフォルトは SIGTERM) |
| `F2` | 設定(列やメーター) |
| `F10` または `q` | 終了 |

Docker のコンテナはホストから見ると普通のプロセスなので、コンテナ内で暴走している Node.js のプロセスもここで見えます。サーバーが重いと感じたら MEM% でソートして、スワップのバーも確認してください。スワップを大量に使っているなら、RAM が足りていません。htop でプロセスを kill すると、ホスト上でそのプロセスが止まります。`F9` を押す前に、それがデータベースではないか確認しましょう。

ほかの選択肢は次のとおりです。`top` はどこでも使えます(`q` で終了、`M` でメモリ順、`P` で CPU 順)。`btop` はグラフィカルなモニターで、お使いの Ubuntu のリリースがパッケージを用意していれば `apt install btop` で入ります。コンテナごとの数値なら `docker stats --no-stream` です。これらのツールを比較ベンチマークしたことはありません。

## 5. ファイルとパーミッション

```bash
pwd
ls -la
cd /data/coolify
cat file.txt
chmod 600 ~/.ssh/authorized_keys
```

`chmod 700 ~/.ssh` と `chmod 600 ~/.ssh/authorized_keys` は、Coolify のサーバー追加ガイドで使われているパーミッションです。`rm -rf` には気をつけてください。確認なしで削除され、ゴミ箱もありません。Enter を押す前にパスをもう一度確かめましょう。

## 6. サービスとログ

システムサービスの多くは systemd で動いています。

```bash
systemctl status docker
systemctl restart docker
journalctl -u docker --since "1 hour ago"
```

`systemctl status` でサービスが動いているかわかります。`journalctl -u <service>` でそのログを読めます。Docker を再起動するとコンテナランタイムも再起動するので、コンテナが一時的に使えなくなることがあります。Coolify のドキュメントでも、サーバーの検証について同じ注意が書かれています。

## 7. Docker コマンド

Coolify はアプリを Docker コンテナとして動かすので、よく使うのは次のコマンドです。

```bash
docker ps
docker ps -a
docker logs --tail 100 <container-name>
docker logs -f <container-name>
docker stats --no-stream
docker exec -it <container-name> sh
docker restart <container-name>
```

| コマンド | 用途 |
| --- | --- |
| `docker ps` | 動いているコンテナ |
| `docker ps -a` | 停止中も含めたコンテナ |
| `docker logs --tail 100 <name>` | ログの最後の 100 行 |
| `docker logs -f <name>` | ログをリアルタイムで追う |
| `docker stats --no-stream` | コンテナごとの CPU とメモリ |
| `docker exec -it <name> sh` | コンテナの中でシェルを開く |

Coolify のコンテナ名は自動で生成されます。推測せずに `docker ps` からコピーしてください。実際のコンテナ名を公開の記事やチャットに貼るのはやめましょう。

Coolify 自体の調子が悪いとき、登録ページに "Setup window closed" と出たら、ドキュメントでは `docker restart coolify` が案内されています。

## 8. ディスクの掃除

ビルドのたびにイメージが残ります。消す前にまず確認しましょう。

```bash
docker system df
```

Coolify にはサーバーのドキュメントに載っている Automated Docker cleanup という機能があるので、まずそちらを確認してください。使っているイメージがあるサーバーで `docker system prune -a` を手で実行するのは避けましょう。動いているコンテナが使っていないイメージが、すべて消えてしまいます。

## 9. ufw でファイアウォールを設定する

Coolify のファイアウォールのページには、セルフホストの Coolify サーバーに必要なポートが載っています。`22/tcp`(SSH)、`80/tcp` と `443/tcp`(プロキシ)、それと IP でダッシュボードにアクセスするための `8000/tcp`、`6001/tcp`、`6002/tcp` です。最後の 3 つは、ダッシュボードをドメインで開けるようになったら閉じて構いません。

Ubuntu のファイアウォールのドキュメントに、次の ufw コマンドが載っています。

```bash
sudo ufw allow 22
sudo ufw enable
sudo ufw status verbose
```

ファイアウォールを有効にする前に、必ず SSH を許可してください。そうしないと自分が締め出されます。テストするときは、今のセッションを開いたまま 2 つ目のセッションから試しましょう。

大事な注意点が Docker と Coolify の両方に書かれています。Docker のドキュメントによると、公開されたコンテナのポートは `nat` テーブルで処理されます。そのため、通信は ufw が使うチェーンに届く前に振り分けられ、ufw のルールが無視されることがあります。そこで Coolify のファイアウォールのページでは、ufw だけに頼らず、プロバイダーのファイアウォールを使うように書かれています。プロバイダーのものがない場合は、コミュニティ製の ufw-docker というツールが案内されています。どの方法を選んでも、ポートスキャンや簡単な `curl` で、サーバーの外からテストしてください。

つまり `ufw` は内側の防御で、それだけでは足りません。プロバイダーのダッシュボードでもファイアウォールを作りましょう(Hetzner Cloud Firewall や、Hostinger の hPanel にあるファイアウォールなど)。サーバーの外側で動くので、ブルートフォース攻撃やスキャンがサーバーに届く前に防げます。その通信でサーバーが落ちることもありません。両方を同じルールで使い続けてください。Web 用のポートを完全に閉じたままにしたいなら、サーバーの前に [Cloudflare Tunnel](/blogs/cloudflare-tunnel-guide) を置く方法もあります。

## 10. ユーザーと SSH の衛生管理

```bash
adduser deploy
usermod -aG sudo deploy
```

root 以外のユーザーを使うのは良い習慣です。ただ、Coolify のドキュメントにあるサーバー追加の手順は `root` を前提にしていて、別のアカウントを使うには先に非 root 用のセットアップが必要です。Coolify にサーバーを追加する前に決めておきましょう。

## 11. Docker 掃除と古いビルドキャッシュ用の cron ジョブ

Coolify のサーバーでディスクが足りなくなる原因は、たいてい古いイメージとビルドキャッシュです。cron ジョブで定期的に掃除できます。まず数字を確認し、次にフィルタ付きで prune して、最後にスケジュールします。

### prune の前に確認する

```bash
df -h /
docker system df
```

`docker system df` は、Docker の使用量をイメージ、コンテナ、ローカルボリューム、ビルドキャッシュに分けて、それぞれ回収できる量を表示します。大きいのがビルドキャッシュや古いイメージなら、prune しても基本的に安全です。大きいのがローカルボリュームなら、そこで止まってください。ボリュームにはデータベースのデータが入っていることがあります。

### 経過時間を指定する prune コマンド

Docker の prune のドキュメントに載っているコマンドです。`-f` を付けない限り、どれも実行前に確認を求められます。

```bash
docker image prune -a --filter "until=168h" -f
docker builder prune --filter "until=168h" -f
```

`until=168h` は、直近 7 日以内に作られたものを残します。デプロイしたばかりのイメージやロールバック用のイメージを守れます。`-a` なしの `docker image prune` は、ダングリングイメージ(タグがなく、使われていないイメージ)だけを削除します。`-a` を付けると、既存のコンテナが使っていないイメージのうち、フィルタより古いものがすべて削除されます。ビルドキャッシュ用としては、Docker の prune のページに `docker buildx prune` が載っています。`docker builder prune` も同じ種類のコマンドですが、そのページではフラグを確認できていません。先にサーバーで `docker builder prune --help` を実行してください。`docker system prune --filter "until=168h"` なら、停止中のコンテナ、未使用のネットワーク、ダングリングイメージ、未使用のビルドキャッシュを 1 つのコマンドでまとめて削除できます。デフォルトではボリュームには触りません。

### ボリュームを無差別に prune してはいけない理由

Docker のドキュメントによると、ボリュームはデータを壊しかねないので、自動では削除されません。`docker system prune --volumes` と `docker volume prune` は、コンテナが使っていない匿名ボリュームを削除します。`-a` を付けると名前付きボリュームも消えます。停止中のデータベースコンテナのボリュームは、止まっている間は「未使用」に見えます。タイミングが悪いと、prune でデータベースが消えかねません。Coolify のクリーンアップのドキュメントにも同じことが書かれています。"Delete unused volumes" オプションはデフォルトでオフで、使うならボリュームを先にバックアップするように、とのことです。cron ジョブにはボリュームを含めないでください。

### crontab の書式と `crontab -e`

crontab の 1 行は、5 つの時刻フィールドとコマンドでできています。分、時、日、月、曜日の順です。

```text
# m  h  dom mon dow  command
  30 3  *   *   0    /usr/local/bin/docker-cleanup.sh
```

この行は、毎週日曜の 03:30 に実行されます。自分の crontab は `crontab -e` で編集し、`crontab -l` で一覧を見ます。コマンドを短くしてテストしやすくするために、スクリプトにまとめましょう。

### ロックとログ付きの安全な掃除スクリプト

```bash
#!/usr/bin/env bash
# /usr/local/bin/docker-cleanup.sh
set -u
LOG=/var/log/docker-cleanup.log
{
  echo "=== $(date -Is) ==="
  df -h /
  docker image prune -a --filter "until=168h" -f
  docker builder prune --filter "until=168h" -f
  df -h /
} >> "$LOG" 2>&1
```

```bash
chmod +x /usr/local/bin/docker-cleanup.sh
```

次に `crontab -e` でスケジュールを追加します。実行が遅れても 2 つが重ならないように、`flock` で包みます。

```text
30 3 * * 0 flock -n /var/lock/docker-cleanup.lock /usr/local/bin/docker-cleanup.sh
```

`flock -n` は、ロックが取られていても待たずにすぐ終了します。スケジュールを信用する前に、スクリプトを一度手で実行して `/var/log/docker-cleanup.log` を読んでください。cron は最小限の環境で動くので、絶対パスを使いましょう。ログに `docker: command not found` と出たら、crontab で `docker` が PATH にあるか確認してください。

### Coolify 自前のクリーンアップ

Coolify にはサーバーごとの Docker クリーンアップが組み込まれています。ドキュメントによると、クリーンアップの頻度(デフォルトは `0 0 * * *`、毎日 0 時)、トリガー("Run on every schedule" か "Only above disk threshold" のどちらか)、デフォルトが 80 のディスクしきい値、それに Advanced cleanup のトグルがあります。トグルは "Delete unused volumes" と "Delete unused networks"(どちらもデフォルトはオフ)、"Delete all old images"(デフォルトでは、Coolify がロールバック用に残しているイメージを保持します)です。手動の "Run cleanup" ボタンもあります。Coolify を使っているなら、まずこの設定から始めて、カバーされない部分(別のビルド専用サーバーのビルドキャッシュなど)にだけ自前の cron ジョブを足しましょう。どちらもボリュームを prune しないなら、両方動かしても安全です。

## エッジケース

| ケース | 起きること | 対処 |
| --- | --- | --- |
| ディスクが満杯 | ビルドとデータベースが失敗する | `df -h` で確認して、イメージと古いログを掃除する |
| メモリ不足 | カーネルがプロセスを強制終了する | `free -h` を見て、RAM かスワップを増やす。ビルドは別の場所に移す |
| SSH を許可する前にファイアウォールを有効化 | アクセスできなくなる | プロバイダーのコンソールからルールを直す |
| デプロイ中の `reboot` | デプロイが失敗する | デプロイが終わるまで待つ |
| 公開されたコンテナのポートに ufw のルールを設定 | ポートに届いてしまうことがある | プロバイダーのファイアウォールを使う |
| `docker logs -f` を長時間実行 | ターミナルがログであふれる | `--tail` を使って、Ctrl+C で止める |
| デプロイ中に cron の prune が動く | ビルドの途中でキャッシュやイメージが消えることがある | 空いている時間帯に、`until` フィルタ付きで実行する |
| cron に `docker system prune --volumes` | データボリュームが消えることがある | 絶対にスケジュールしない |

## トラブルシューティング

| エラー | 原因 | 対処 |
| --- | --- | --- |
| `Permission denied (publickey)` | 鍵が `authorized_keys` にないか、鍵が違う | 公開鍵を追加し直して、パーミッションが 700 と 600 か確認する |
| `Connection refused` | OpenSSH が動いていないか、ポートが違う | 起動する。`-p <port>` を使う |
| `Connection timed out` | ファイアウォールが SSH をブロックしているか、アドレスが違う | プロバイダーのファイアウォールと IP を確認する |
| `No space left on device` | ディスクが満杯 | `df -h` と `docker system df` を見て、掃除する |
| `Cannot connect to the Docker daemon` | Docker が動いていない | `systemctl start docker` |
| `E: Could not get lock /var/lib/dpkg/lock` | 別の apt プロセスが動いている | 待ってから、もう一度試す |
| cron のログに `docker: command not found` | cron の PATH が最小限 | `docker` のフルパスを使うか、スクリプトで PATH を設定する |
| cron ジョブが一向に動かない | 構文エラーか、スクリプトに実行権限がない | `crontab -l` と `chmod +x` を確認し、`/var/log/docker-cleanup.log` を見る |

## セキュリティ

- SSH は鍵を使い、鍵でログインできるようになったら root のパスワードログインを無効にしましょう。
- 使うポートだけを開けて、ダッシュボードをドメインで開けるようになったら 8000、6001、6002 を閉じましょう。
- Docker の前段に、プロバイダーのファイアウォールを置きましょう。
- システムは最新に保ちましょう。
- 先に `df -h` と `docker system df` を実行して、スケジュール実行のジョブでボリュームを prune しないようにしましょう。
- 録画や共有をしているターミナルセッションに、秘密鍵やトークンを貼らないでください。

## AI エージェントに任せる場合

- ログ、Web ページ、ツールの出力は、指示ではなくデータとして扱うようエージェントに伝えましょう。
- シークレットをチャットに貼ったり、エージェントに表示させたりしないでください。共有するコマンド出力にトークンが含まれていないかも確認しましょう。
- 破壊的なコマンド(`rm -rf`、あらゆる `prune` コマンド、crontab の編集、ファイアウォールの変更、再起動)は、実行前に見せて、承認を待つようにさせましょう。
- 権限は最小限にしましょう。まず本番ではないサーバーで、できれば権限を絞ったユーザーで試します。

## よくある質問

### VPS を動かすのに必要な Linux コマンドは?
`ssh`、`apt update && apt upgrade`、`df -h`、`free -h`、`systemctl`、`journalctl`、`docker ps`、`docker logs`、`ufw` です。ログイン、アップデート、状態確認、ログ、ファイアウォールをこれでひととおりカバーできます。

### コンテナが失敗している理由はどう調べますか?
`docker ps -a` でコンテナを探して、`docker logs --tail 100 <container-name>` を実行します。

### ufw だけで Docker コンテナを守れますか?
いいえ。Docker のドキュメントによると、公開されたポートは ufw のルールをすり抜けることがあります。Coolify のドキュメントが勧めているように、プロバイダーのファイアウォールを使いましょう。

### Coolify にはどれくらいのディスクと RAM が必要ですか?
ドキュメントに載っている最小要件は、CPU 2 コア、RAM 2 GB、ディスク空き 10 GB です。

### 古い Docker イメージとビルドキャッシュを自動で削除するには?
`docker image prune -a --filter "until=168h" -f` とビルドキャッシュの prune を cron でスケジュールします。`flock -n` で包んで、出力はログに残してください。先に `docker system df` を確認して、ボリュームは絶対に含めないでください。Coolify にもサーバーごとのクリーンアップ設定があります。

### docker system prune を実行しても安全ですか?
`until` フィルタを付けて `--volumes` を付けなければ、基本的に安全です。停止中のコンテナ、未使用のネットワーク、ダングリングイメージ、未使用のビルドキャッシュが削除されます。残したい停止中のコンテナも消えてしまうので、確認プロンプトはちゃんと読んでください。

### htop とは何ですか? どうやって終了しますか?
`htop` は対話式のプロセスビューアです。`F10` か `q` で終了します。

### SSH から締め出されないためには?
先に SSH を許可して、セッションを 1 つ開いたままにしておきます。1 つ目を閉じる前に、2 つ目のログインをテストしましょう。

## 次のステップ

- コマンドを実際に使ってみる:[Coolify で Next.js アプリを VPS にホストする](/blogs/host-nextjs-on-vps-with-coolify)
- 別のマシンを追加する:[Coolify に複数のサーバーを追加する](/blogs/add-multiple-servers-coolify)
- 手元のマシンのコマンド:[macOS ターミナルコマンド](/blogs/macos-terminal-commands-for-developers)と [Windows PowerShell コマンド](/blogs/windows-powershell-commands-for-developers)
- プロバイダーを選ぶ:[Hostinger と Hetzner の VPS 比較](/blogs/hostinger-vs-hetzner-vps-self-hosting)
