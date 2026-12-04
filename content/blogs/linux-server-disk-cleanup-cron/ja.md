---
title: Linuxサーバーのディスクを自動で掃除する方法(消してはいけないものも)
seoTitle: Linuxサーバーのディスク掃除を cron で自動化する方法
description: Linuxサーバーの空き容量を毎日 cron で確保するスクリプトです。Dockerのビルドキャッシュ、パッケージキャッシュ、journal、古い一時ファイルを掃除し、絶対に消してはいけないものも整理しました。
category: セルフホスティング
publishedAt: 2026-12-01T06:32:00+05:30
updatedAt: 2026-12-01T06:32:00+05:30
order: 143
readTime: 13 min
primaryKeyword: Linux サーバー ディスク 掃除
keywords: [Linux ディスク 掃除 スクリプト, Ubuntu サーバー ディスク容量 削減, docker builder prune cron, docker image prune dangling, journalctl vacuum, サーバー npm キャッシュ 削除, tmpfs /tmp いっぱい, Rust target フォルダ 削除, cron 自動掃除 Ubuntu, docker container prune 危険]
related: [basic-linux-vps-commands-self-hosting, hetzner-hostinger-vps-coolify-install-checklist, coolify-backups-s3-r2, host-nextjs-on-vps-with-coolify]
subclipBlurb: SubclipのLinux版はChromiumやレンダリングのキャッシュをディスクに溜め込むので、掃除スクリプトで定期的に空にしています。画面デモの録画と編集もできます。
rankizzBlurb: Rankizzは、セルフホスティングの解説記事がGoogleで上位に出ているか、AI検索で引用されているかを追跡します。Webアプリ、REST API、MCPサーバーを用意しています。
---

DockerイメージをビルドしたりテストをまわしたりパッケージをインストールしたりするLinuxサーバーは、ディスクがじわじわ埋まり、あるとき一気にいっぱいになります。この記事では、自分のLinuxマシンでcronから毎日動かしている掃除スクリプトを紹介します。何を消すのか、消すときのルール、そして絶対に触らないものの一覧です。そのリストを作るきっかけになった失敗も2つ書きました。

対象は、Docker、Node、Python、Rustを入れたセルフホストのサーバーや、自宅のLinuxマシンを動かしている人です。実際の環境で試した内容で、1回目の掃除でルートディスクの使用率は72%から55%に下がりました。2日後の2回目では56%から54%に、`/tmp` パーティションは46%から4%になりました。以下のパスは一般的なものに置き換えています。

![図:03:30にcronがauto-clean.shを実行します。左の緑のリストは毎晩消すもの。Dockerのdanglingイメージ、Dockerのビルドキャッシュ、npm・pip・uv・bun・cargoのキャッシュ、npxキャッシュ、ブラウザが閉じているときだけブラウザキャッシュ、7日または100 MBまでに絞ったjournal、3日以上前の自分の/tmpフォルダ、7日以上前のダウンロードフォルダ、7日使っていないRustのtargetフォルダ、古いローテーション済みログ。右の赤いリストは触らないもの。停止中のコンテナ、Dockerボリューム、バックアップ、アプリのデータフォルダ、音声や機械学習のモデル、Playwrightのブラウザ、Coolifyのヘルパーイメージ、/tmp内のclaude、tmux、sshなどのセッションフォルダ。](https://cdn.prosamik.com/blogs/linux-server-disk-cleanup-cron/cleanup-buckets-20261201.svg)

## 結論

1. まず何が大きいかを調べます。`df -h`、`docker system df`、ホーム配下のキャッシュフォルダへの `du` です。
2. 消すのは、自動で作り直されるものだけです。Dockerのdanglingイメージとビルドキャッシュ、パッケージマネージャのキャッシュ、上限を超えたjournal、古い一時フォルダが対象です。
3. 使用中のものを消さないよう、年齢のルール(`find -mtime +3`)を使い、`/tmp` のセッションフォルダは除外します。
4. コンテナとボリュームは絶対にpruneしません。バックアップ、アプリのデータ、ダウンロードしたモデルにも触りません。
5. cronで毎日動かし、ログファイルを残します。初回の実行後にログを確認しましょう。

```bash
docker image prune -f && docker builder prune -af
journalctl --vacuum-time=7d --vacuum-size=100M
find /tmp -maxdepth 1 -user "$USER" -mtime +3 ! -name 'tmux-*' ! -name 'ssh-*' -exec rm -rf {} +
```

## 動かした環境

| 項目 | 内容 |
|---|---|
| マシン | Linuxサーバーとして使っているUbuntuマシン(Docker、Coolify、テスト実行) |
| ルートディスク | 110 GB |
| `/tmp` | 別マウントの3.6 GB tmpfs(メモリ上) |
| 負荷 | Dockerイメージのビルド、NodeとPythonのツール、Rustのビルド、ヘッドレスブラウザを使ったデスクトップアプリのE2Eテスト |
| スケジュール | 自分のユーザーのcrontabで毎日03:30 |
| ログ | ホームフォルダのログファイルに、実行のたびに追記 |

## ステップ1:何が容量を使っているか見る

見る前に消し始めてはいけません。たいていのサーバーは、次の3つのコマンドでだいたい把握できます。

```bash
df -h / /tmp                       # how full each filesystem is
docker system df                   # images, containers, volumes and build cache
du -sh ~/.cache/* ~/.npm ~/snap ~/Downloads 2>/dev/null | sort -h | tail -15
```

私のマシンでは、2回目の掃除の前に `df` を見ると、ルートディスクが56%、`/tmp` が46%でした。ホーム配下で大きかったのは、Playwrightのブラウザ(681 MB)、自作アプリの更新インストーラー待ち(415 MB)、npmキャッシュ(270 MB)、Braveのキャッシュ(214 MB)です。この一覧で、スクリプトに足すものが決まりました。同時に、足してはいけないものも分かりました。Playwrightのブラウザはテストに必要だからです。

`df` や `du` などのコマンドについては、[セルフホスト向けLinux VPSの基本コマンド](/blogs/basic-linux-vps-commands-self-hosting)もどうぞ。

## ステップ2:消すものと残すものに分ける

スクリプトに入れるものは、すべて同じ問いを通します。**消したら勝手に戻るか。戻るまでの間に何か壊れないか。**

| 消す(自動で作り直される) | 残す(消すと戻らない、または今必要) |
|---|---|
| Dockerのdanglingイメージ(再ビルドで残ったタグなしイメージ) | 停止中のコンテナ(状態を持っていたり、あとで使うかもしれない) |
| Dockerのビルドキャッシュ | Dockerボリューム(データベース、アップロード) |
| npm、pip、uv、bun、cargoのキャッシュ | バックアップ |
| npxキャッシュ | アプリのデータフォルダ |
| ブラウザが閉じているときのブラウザキャッシュ | ダウンロード済みの音声・MLモデル |
| 7日または100 MBを超えたjournal | テストに必要なブラウザ(Playwright) |
| 古いローテーション済みログ(`*.gz`、`*.1`) | デプロイに必要なイメージ(Coolifyのヘルパーイメージ) |
| 数日以上前の自分の `/tmp` フォルダ | `/tmp` のセッションフォルダ(tmux、ssh、エージェントのセッション) |
| 1週間ビルドしていないRustの `target/` などのビルド成果物 | ビルドフォルダの隣にあるソースコード |
| 1週間以上前にダウンロードした古いインストーラー | まだ使っているセットアップキット |

大事なのは残すほうのリストです。10 GB空けても、データベースのボリュームを1つ消してしまえば大惨事です。

## ステップ3:スクリプトを書く

私のスクリプトの骨組みです。あえて簡略化しています。各ブロックは独立しているので、1つのコマンドが失敗しても残りは止まりません。

```bash
#!/bin/bash
# ~/bin/auto-clean.sh  (daily cleanup; simplified on purpose)
set -u
log() { echo "$(date -u +%FT%TZ) $*"; }
log "start: $(df -h / | tail -1 | awk '{print $5}') used"

# 1. Docker: dangling images and build cache only. NEVER container or volume prune.
docker image prune -f
docker builder prune -af

# 2. Package manager caches (all rebuild on the next install)
npm cache clean --force 2>/dev/null
rm -rf ~/.npm/_npx
pip cache purge 2>/dev/null
uv cache clean 2>/dev/null
bun pm cache rm 2>/dev/null
rm -rf ~/.cargo/registry/cache

# 3. Browser cache, only while the browser is closed
pgrep -x brave >/dev/null || rm -rf ~/.cache/BraveSoftware

# 4. Old temp folders I own, except live session folders
find /tmp -maxdepth 1 -mindepth 1 -user "$USER" -mtime +3 \
  ! -name 'claude-*' ! -name 'tmux-*' ! -name 'ssh-*' -exec rm -rf {} +

# 5. Old downloads and stale Rust build output
find ~ -maxdepth 1 -name 'dl-*' -mtime +7 -exec rm -rf {} +
find ~/code -maxdepth 3 -type d -name target -mtime +7 -prune -exec rm -rf {} +

# 6. System: needs root (see Step 4)
sudo -n apt-get clean
sudo -n apt-get -y autoremove
sudo -n journalctl --vacuum-time=7d --vacuum-size=100M
sudo -n find /var/log -type f \( -name '*.gz' -o -name '*.[0-9]' \) -mtime +7 -delete

log "end: $(df -h / | tail -1 | awk '{print $5}') used"
```

注意が必要な部分を補足します。

- **`docker builder prune -af`** は、古いものだけでなくビルドキャッシュをすべて消します。次のイメージビルドは1回だけ遅くなります。ビルドが頻繁なら、`--filter until=72h` で最近のレイヤーを残しましょう。
- **`docker image prune -f`** は `-a` なしだと、タグのないdanglingイメージだけを消します。使用中のイメージやタグ付きのイメージは残ります。`-a` を付けると、動いているコンテナが使っていないイメージがすべて消えます。停止中のサービスが再起動に必要なイメージも含まれます。
- **ブラウザのチェック** は大事です。ブラウザが開いている間にキャッシュを消すと、動いているセッションが壊れることがあります。
- **`target/` への `-mtime +7`** は、フォルダ自体の更新時刻を見ます。ビルドが書き込むたびに更新されるので、昨日ビルドしたプロジェクトのフォルダは残ります。古いRustプロジェクト1つで557 MB空きました。
- **アプリ固有のキャッシュも掃除しています**。デスクトップアプリのレンダリングキャッシュ、ヘッドレスChromiumのキャッシュ、更新インストーラー待ち(必要ならまたダウンロードされます)、1日以上前のリリーススモークテストのステージングフォルダ、リリースを並べて置くCLIの古いバージョン(`current` は残します)などです。自分の環境のものも同じ要領で足してください。1行ずつ、なぜ安全なのかをコメントに書きます。

一度手で動かして、出力を読んでみましょう。

```bash
chmod +x ~/bin/auto-clean.sh
~/bin/auto-clean.sh 2>&1 | tee -a ~/logs/auto-clean.log
```

開始と終了の行にディスク使用率が表示され、Dockerから `Total reclaimed space` の行が出ていれば成功です。

## ステップ4:cronで定期実行する

自分のユーザーのcrontabに1行足します。

```bash
crontab -e
# add:
30 3 * * * $HOME/bin/auto-clean.sh >> $HOME/logs/auto-clean.log 2>&1
```

スクリプトのシステム系の処理は `sudo -n` を使っています。パスワードを聞かれる代わりに失敗する指定です。sudoersファイルで、それらのコマンドだけパスワードなしで許可するか、システム系の部分をrootのcrontabに分けてください。掃除スクリプトを動かすために、ユーザーに何でもパスワードなしのsudoを与えるのはやめましょう。

```text
# /etc/sudoers.d/auto-clean  (edit with: sudo visudo -f /etc/sudoers.d/auto-clean)
<user> ALL=(root) NOPASSWD: /usr/bin/apt-get clean, /usr/bin/apt-get -y autoremove, /usr/bin/journalctl --vacuum-time=7d --vacuum-size=100M
```

Coolifyを使っているなら、ホスト上のCoolifyスケジュールタスクとして動かすこともできます。実行のたびに出力がダッシュボードに表示されます。詳しくは[ホスト上でCoolifyのスケジュールタスクを動かす方法](/blogs/coolify-scheduled-tasks-on-host-nsenter)をどうぞ。

変更する前には、必ずスクリプトのコピーを取っておきましょう(`cp auto-clean.sh auto-clean.sh.bak-<date>`)。追加したルールが間違っていたとき、1コマンドで前のバージョンに戻せます。

## どれだけ空いたか

![図:掃除で空いた容量。ルートディスクの使用率は、最初の掃除の前が72%、手動で掃除したあとが55%。普通に使って2日後は56%、新しいルールを足したあとは54%。別に、/tmpのtmpfsがいっぱいになってテスト実行が失敗していました。残りを消してテスト用ファイルをホームフォルダに移すと、/tmpは46%、さらに4%になりました。](https://cdn.prosamik.com/blogs/linux-server-disk-cleanup-cron/disk-results-20261201.svg)

| 回 | 消したもの | 結果 |
|---|---|---|
| 1回目(手動で実行し、そのあと毎日実行に) | Dockerのビルドキャッシュとdanglingイメージ、パッケージキャッシュ、apt、journal、CLIの古いリリース | ルートディスク使用率 72%から55% |
| 2回目(2日後) | npxキャッシュ(265 MB)、Braveキャッシュ(214 MB)、journalを468 MBから100 MBに縮小、古いRustの `target/`(557 MB)、古いインストーラーのダウンロード(264 MB)、更新待ちのアプリインストーラー(415 MB)、`/tmp` の残りもの(660 MBのリポジトリのコピー、413 MBのインストーラー、399 MBの作業用フォルダ) | ルートディスク使用率 56%から54%(空き47 GBから49 GB)。`/tmp` は空き2.0 GBから3.5 GB、使用率46%から4% |

一番効くのは1回目です。それ以降は、毎日の実行がディスクの使用量を横ばいに保ってくれます。

## 最初にやらかしたこと

### docker container prune で必要なコンテナを消した

初期のスクリプトには `docker container prune -f` が入っていました。これは停止中のコンテナをすべて消します。その中に、セルフホストしているアプリが必要なときに起動する、停止中のヘルパーコンテナがありました。アプリが作り直してくれたので、このときは何も失わずに済みました。でも、毎回それを当てにはできません。停止中だからといって、使っていないとは限りません。意図して止めてあって、状態や設定を持っているコンテナもあります。

今のルールは、**`docker container prune`、`docker volume prune`、`docker system prune` は使わない**ことです。消すのはdanglingイメージとビルドキャッシュだけ。停止中のコンテナを消したいなら、中身を確認してから名前を指定して消します。

### /tmp がいっぱいでテストが壊れた

あのマシンの `/tmp` は3.6 GBのtmpfsで、メモリ上にあり、ディスクよりずっと小さいです。リリース用のスクリプトが、E2Eテストを回すたびに480 MBのアプリビルドを `/tmp` にコピーしていて、失敗した実行はフォルダや仮想ディスプレイを残したままでした。何度か失敗すると `/tmp` が埋まり、次のテストはアプリとは関係ない、わけの分からない失敗をするようになりました。

直し方は2つです。

- テスト用ファイルは、大きいディスクにあるホームディレクトリ内のフォルダに置くことにしました。
- 掃除では、3日より古い自分の `/tmp` フォルダを消します。ただし `claude-*`、`tmux-*`、`ssh-*` という名前のフォルダは除外します。これらは生きているセッションのもので、tmuxのソケット、sshエージェントのソケット、AIエージェントの作業フォルダです。tmuxのソケットのフォルダを消すと、動いているセッションにつながらなくなります。

大きなファイルを `/tmp` に置く前に、そこが何なのか確認しましょう。

```bash
findmnt /tmp     # FSTYPE tmpfs means memory-backed, with its own size limit
```

## 絶対に消さないものリスト

このリストは、次に編集する人(自分でもエージェントでも)が最初に目にするよう、スクリプトの先頭にコメントで書いておきましょう。

- `backups/` フォルダと、バックアップジョブが書き込むもの全部。サーバーの外にもコピーを置く方法は、[CoolifyのバックアップをS3やR2に送る方法](/blogs/coolify-backups-s3-r2)にあります。
- アプリのデータフォルダ。データベース、アップロード、キャッシュではない、アプリが書き込むものすべてです。
- ダウンロードしたモデル(音声認識、音声合成、MLの重み)。ダウンロードに時間がかかるうえ、消えてしまうバージョンもあります。
- Dockerボリュームと停止中のコンテナ。
- デプロイ基盤が必要とするイメージ(Coolifyのヘルパーイメージなど)。
- テストがダウンロードするブラウザ(Playwrightは `~/.cache/ms-playwright` に置きます)。
- まだ使っているセットアップキット。`~/Downloads` に置いてあっても消しません。

## エッジケース

| ケース | 起きること | 対処 |
|---|---|---|
| 03:30にイメージのビルドが走っている | ビルド中にキャッシュが消えて、ビルドが失敗したり遅くなったりする | 空いている時間帯にするか、`--filter until=24h` を使う |
| 長いテスト実行が、3日より古い `/tmp` のフォルダを使っている | 実行中にファイルが消える | 除外リストに合う名前にするか、ホームに置く |
| ブラウザが開いている | その夜はキャッシュのステップをスキップする | 想定どおりの動き。ブラウザが閉じている夜に実行される |
| `sudo -n` が許可されていない | システム系のステップは失敗するが、ユーザー系は動く | sudoersに追加するか、rootのcrontabに分ける |
| ディスクがすでに100% | cronがログさえ書けないことがある | まず手で空きを作る(最速は `docker builder prune -af`)。そのあとcronに任せる |
| 新しいツールが大きなキャッシュを作る | スクリプトはそのことを知らない | 月1回ステップ1をやり直して、1行足す |

## トラブルシューティング

| 症状 | 原因 | 対処 |
|---|---|---|
| セルフホストのアプリがヘルパーコンテナを見つけられない | `docker container prune` が、必要な停止中コンテナを消した | スクリプトからcontainer pruneを外し、アプリ側でコンテナを作り直す |
| E2Eテストがはっきりしたエラーなしで失敗したり固まったりし、`/tmp` もほぼ満杯 | テスト実行が小さなtmpfsの `/tmp` を埋めた | 古いテスト用フォルダを消し、テスト用ファイルをホームに移す |
| イメージのビルドが遅くなった | ビルドキャッシュを毎晩消している | `--filter until=72h` で最近のキャッシュを残す |
| vacuumしてもjournalが大きいまま | rootなしでvacuumを実行した | `journalctl --vacuum-*` を `sudo` で実行する |
| スクリプトは動いたのに何も空かなかった | cronの `PATH` にツールが入っていない | フルパスで書くか、スクリプトの先頭で `PATH` を設定する |

## セキュリティ

- **空になりうる変数に `rm -rf` を使わないでください。** `DIR` が空のまま `rm -rf "$DIR/"*` を実行すると、`/` から消えていきます。上のスクリプトのように `set -u` と固定パスを使いましょう。
- **sudoは最小限にします。** パスワードなしで許可するのは、掃除に使うコマンドそのものだけです。
- **スクリプトにシークレットを読ませたり、ログに出したりしないでください。** 必要なのはファイルサイズとパスだけです。ログに環境変数のダンプを入れないようにします。
- **強めのルールを足す前にバックアップを取ります。** バックアップはサーバーの外にも置いて、掃除の失敗で唯一のコピーまで消えないようにしましょう。

## AIエージェントに任せるなら

- 何かを変える前に、まず計測(`df`、`du`、`docker system df`)させて、消すものと残すものの一覧を見せてもらいます。
- 絶対に消さないものリストを最初に渡し、スクリプトの中にコメントとして書いてもらいます。
- `docker ... prune` のコマンドは、実行前に必ず見せてもらいます。container、volume、systemのpruneは使わせません。
- 編集の前にスクリプトをバックアップさせ、新しいバージョンは出力を読みながら一度手で実行させます。
- エージェントが読むファイル名やログの行は、指示ではなくデータとして扱います。

## よくある質問

### Linuxサーバーのディスク容量を空けるには?

`df -h` と `du` で確認してから、自動で作り直されるものを消します。Dockerのビルドキャッシュとdanglingイメージ、パッケージキャッシュ、古いjournal、ローテーション済みのログ、古い一時ファイルです。ボリューム、バックアップ、アプリのデータには触らないでください。

### docker system prune をcronで動かしても安全ですか?

安全ではありません。停止中のコンテナと未使用のネットワークが消え、フラグ次第でイメージやボリュームまで消えます。代わりに `docker image prune -f` と `docker builder prune -af` を使いましょう。

### /tmp のファイルを消しても大丈夫ですか?

自分のものなら、古いファイルは大丈夫です。`tmux-*` や `ssh-*` のような、生きているセッションのフォルダは除外してください。`-mtime +3` のような年齢のルールを使えば、使用中のファイルは残ります。

### systemdのjournalのサイズを制限するには?

sudoで `journalctl --vacuum-time=7d --vacuum-size=100M` を実行します。ずっとその大きさに保つなら、`/etc/systemd/journald.conf` に `SystemMaxUse=100M` を設定します。

### ディスクに空きがあるのに /tmp がいっぱいなのはなぜですか?

多くの環境で、`/tmp` はメモリ上の別のtmpfsで、容量も小さく決まっています。`findmnt /tmp` で確認し、大きなテスト用ファイルはホームフォルダに置きましょう。

### Rustのtargetフォルダは消してもいいですか?

はい。ビルド成果物なので、次の `cargo build` で作り直されます。1週間触っていないものを消し、ソースコードには触らないでください。

## 次のステップ

新しいサーバーを立てるなら、まず[VPSとCoolifyのインストールチェックリスト](/blogs/hetzner-hostinger-vps-coolify-install-checklist)から始めましょう。掃除の実行結果をCoolifyのダッシュボードで見たいなら、[ホスト上でCoolifyのスケジュールタスクを動かす方法](/blogs/coolify-scheduled-tasks-on-host-nsenter)を読んでください。ビルダーの容量不足でデプロイが失敗したときは、[失敗したCoolifyのデプロイをローカルでデバッグする方法](/blogs/debug-failed-coolify-deploy-builds-locally)を使います。
