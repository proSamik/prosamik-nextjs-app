---
title: macOS ターミナルの使い方:開発者が毎日使う基本コマンド
seoTitle: macOS ターミナルのコマンド一覧|開発者向け基本ガイド
description: 開発者が毎日使う macOS ターミナルのコマンドをまとめました。ファイル操作、top でのプロセス確認、ネットワーク、ssh、df と du、Homebrew、キャッシュ掃除、cron と launchd の違いまで。
category: デプロイ
publishedAt: 2026-11-18T23:32:44+05:30
updatedAt: 2026-11-18T23:39:27+05:30
order: 47
readTime: 12 min
primaryKeyword: mac ターミナル コマンド
keywords: [mac ターミナル コマンド, mac ターミナル 開発者, zsh コマンド, homebrew コマンド, launchd cron 違い, mac ssh コマンド]
related: [basic-linux-vps-commands-self-hosting, ssh-into-linux-vm-from-mac, windows-powershell-commands-for-developers, host-nextjs-on-vps-with-coolify]
subclipBlurb: Subclip は画面のデモを録画して編集できるので、ターミナルでの作業を一度録っておけば、チームメイト向けの短い手順動画にそのまま仕上げられます。
rankizzBlurb: Rankizz は公開したガイドの検索順位と AI 検索での引用を追跡できるので、コマンド早見表のようなリファレンスページを育てるときに役立ちます。
---

VPS を Mac から管理しているなら、サーバー側の Linux コマンドはもう慣れているはずです。ただ、Mac 本体は別物です。シェルは zsh で、ユーザーランドは BSD 由来なので、Linux でおなじみのツールが違う動きをしたり、そもそも存在しなかったりします。この記事では、開発者が毎日使う macOS ターミナルのコマンドを、[Linux VPS の基本コマンド](/blogs/basic-linux-vps-commands-self-hosting)の記事と同じ順番でまとめました。ファイル、プロセス、ネットワーク、ssh、ディスク、Homebrew、キャッシュ掃除、定期実行です。

必要なのはターミナルアプリ(アプリケーション、ユーティリティ、ターミナル)が入った Mac だけです。特に断りがなければ、`sudo` は必要ありません。

![図:このガイドで扱うmacOSのターミナルコマンドを、zshとBSD系のユーザーランドを中心にまとめたマップです。ファイルはls -laとcp -R、プロセスはtopとkill、ポートはlsof -i、ネットワーク確認はping、curl、dig、nc、sshはssh-keygenとssh-add、ディスク使用量はdf、du、ncdu、それにHomebrewのメンテナンスと、cronまたはlaunchdによる定期ジョブです。最初にxcode-select --installを実行し、次にHomebrewを入れます。](https://cdn.prosamik.com/blogs/macos-terminal-commands-for-developers/macos-terminal-command-groups-diagram-20261214.webp)

## 先に結論

ファイルは `ls`、`cd`、`cp`、`mv`、`rm`、プロセスは `top` か `ps aux`、ポートを使っているものは `lsof -i :3000`、サーバーへの接続は `ssh`、ディスクは `df -h` と `du -sh`、パッケージ管理は `brew` を使います。Mac で定期実行したいときは、Apple が `cron` より `launchd` を推奨しています。

```bash
ls -la                  # list files, including hidden
top -o cpu              # live processes sorted by CPU
lsof -i :3000           # who is using port 3000
df -h                   # disk space per volume
du -sh ~/Library/Caches # size of one folder
brew update && brew upgrade
ncdu ~                  # find what is eating disk space
```

## 検証環境

| 項目 | 内容 |
| --- | --- |
| シェル | zsh(最近の macOS のデフォルトのログインシェル) |
| ターミナル | Terminal.app、または任意のターミナルエミュレータ |
| パッケージマネージャー | Homebrew(別途インストール) |
| ユーザーランド | BSD 系ツール。GNU/Linux とはオプションが違うものがあります |
| 接続先 | ssh で届く任意の Linux VPS |

## 最初に入れておくもの

ターミナルと zsh は Mac に最初から入っています。まず Homebrew を入れて、そのあとでこの記事で使うツールを入れましょう。Homebrew のインストールコマンドはスクリプトをダウンロードして実行するものなので、実行する前に Homebrew の公式サイトで最新のコマンドを確認してください。

```bash
# 1. Command line tools (git, make, clang)
xcode-select --install

# 2. Homebrew: copy the current one-line installer from brew.sh, then confirm
brew --version

# 3. Handy tools used below
brew install htop ncdu wget
```

`htop` は使いやすい `top` で、`ncdu` はディスク使用量を見て回れるツールです。後半のキャッシュ掃除で使います。

## ファイルとフォルダ

基本のファイルコマンドは Linux と同じです。`ls -la` は隠しファイルも含めて一覧表示し、`cd` でディレクトリを移動、`pwd` で今の場所を表示、`mkdir -p a/b/c` で入れ子のフォルダを作成、`cp -R` でフォルダをコピーします。

```bash
pwd
ls -la
mkdir -p ~/projects/my-app
cp -R ./my-app ./my-app-backup
mv old-name.txt new-name.txt
open .            # open the current folder in Finder
```

`rm` にはゴミ箱がありません。`rm -rf folder` はその場で完全に削除します。パスが変数から来る場合は、先に `echo` か `ls` で中身を表示して確認しましょう。ファイル検索は `find . -name "*.log"`、ファイルの中身の検索は `grep -rn "text" .` が使えます。macOS 特有の便利コマンドは、ファイルや URL をデフォルトのアプリで開く `open` と、クリップボードへの入出力を行う `pbcopy` / `pbpaste` です。

```bash
cat ~/.ssh/id_ed25519.pub | pbcopy   # copy a public key to the clipboard
```

sed について注意です。macOS には BSD 版の `sed` が入っていて、`-i` にはバックアップ用の接尾辞を明示する必要があります。Mac では `sed -i '' 's/a/b/' file` と書きます。Linux サーバーの GNU sed なら `sed -i 's/a/b/' file` で通ります。両方の環境で動かすスクリプトは、この違いでよく壊れます。

## プロセス:top、ps、kill

`top` は標準のリアルタイムプロセスビューアです。macOS ではソートのオプションが `-o` なので、`top -o cpu` で CPU 順、`top -o mem` でメモリ順になります。`q` で終了します。Linux の `top` とはオプションが違うため、Linux のコマンドをそのままコピーせず、確認してから使ってください。

```bash
top -o cpu
ps aux | grep node        # find a process by name
kill 12345                # ask a process to stop (SIGTERM)
kill -9 12345             # force kill, last resort
```

もっと見やすくしたいなら、Homebrew で `htop` を入れます。`brew install htop` のあとに `htop` を実行してください。コアごとの負荷やツリー表示が見られて、一覧からそのままプロセスを終了することもできます。最近の macOS では、すべてのプロセス情報を表示するのに `sudo htop` が必要な場合があります。

GUI で同じことをしたいなら「アクティビティモニタ」です。すでにシェルの中にいるときや ssh で接続しているときは、ターミナルのほうが速いです。

## ポートを使っているプロセスを探す

開発者がいちばんよく出会うトラブルが `EADDRINUSE` です。ポート 3000 が使われていて、開発サーバーが起動できません。macOS では `lsof` を使います。

```bash
lsof -i :3000
```

コマンド名と PID が書かれた行が出てきます。`kill <PID>` で止めましょう。待ち受け中の TCP ポートをすべて見るには次のとおりです。

```bash
lsof -iTCP -sTCP:LISTEN -n -P
```

Linux の `ss` や `netstat -tulpn` は macOS では同じ動きをしないので、ここでは `lsof` を使うのがおすすめです。

## ネットワークの確認

ネットワーク系のツールは、ほとんどが macOS にも同じ名前で入っています。

```bash
ping -c 4 app.example.com            # reachability, 4 packets
curl -I https://app.example.com      # headers only
curl -s https://app.example.com/api/health
dig +short app.example.com A         # DNS lookup
nc -vz app.example.com 443           # is a TCP port open
ipconfig getifaddr en0               # your local address on Wi-Fi (en0 is typical, not guaranteed)
```

`nc -vz host port` は、新しい VPS のファイアウォール設定をさっと確かめたいときに便利です。`traceroute` と `nslookup` も使えます。`dig` で正しい IP が返ってくるのにサイトが開かないなら、原因は DNS ではなく、サーバーかプロキシ側にあります。

## Mac から ssh する

macOS には OpenSSH が入っているので、ターミナルからそのまま `ssh` が使えます。鍵を一度作って、公開鍵をサーバーに登録します。

```bash
ssh-keygen -t ed25519 -C "my-laptop"
ssh-add --apple-use-keychain ~/.ssh/id_ed25519
ssh <user>@<server-ip>
```

長い接続情報は `~/.ssh/config` に書いておけば、`ssh my-vps` だけで接続できます。

```text
Host my-vps
  HostName <server-ip>
  User <user>
  IdentityFile ~/.ssh/id_ed25519
  AddKeysToAgent yes
  UseKeychain yes
```

`UseKeychain` は Apple 独自のオプションなので、Linux のクライアントではエラーになります。ファイルのコピーには `scp` か `rsync -avz`、トンネルには `ssh -L 8080:127.0.0.1:8000 my-vps` を使います。仮想マシンへの接続をもっと詳しく知りたい方は、[Mac から Linux VM に SSH 接続する](/blogs/ssh-into-linux-vm-from-mac)を読んでみてください。

## ディスク使用量:df と du

`df -h` はボリュームごとの空き容量を表示します。最近の macOS では、メインのデータボリュームが読み取り専用のシステムボリュームとは別にマウントされています。そのため `/` の数字は小さく見えても、実際に埋まっていくのはデータボリュームのほうです。

```bash
df -h
du -sh ~/Library/Caches
du -sh ~/* 2>/dev/null | sort -h | tail -10   # ten biggest folders in home
du -d 1 -h . | sort -h                         # one level deep, current folder
```

BSD の `du` は深さの指定に `-d 1` を使います。GNU の `du` は `--max-depth=1` です。`sort -h` は人間が読みやすいサイズ表記でソートでき、macOS でも動きます。

## Homebrew

Homebrew は、Mac で開発ツールを入れるときの定番パッケージマネージャーです。インストールは brew.sh の公式手順に従ってください。そのあと、毎日使うのは次のコマンドです。

```bash
brew update          # fetch the newest formulae
brew outdated        # what has a newer version
brew upgrade         # upgrade outdated, unpinned packages
brew install htop
brew list            # installed formulae and casks
brew doctor          # check for problems
brew services list   # managed background services
```

Homebrew のマニュアルによると、`brew upgrade -n`(または `--dry-run`)は、実際には更新せずに、何が更新されるかだけを表示します。大きな更新の前には必ず試してください。アップグレードで Node や Postgres のメジャーバージョンが上がることがあるからです。`brew services start <name>` は、サービスを今すぐ起動して、ログイン時の自動起動にも登録します。

## ディスク容量を安全に空ける

基本ルールは、まず測る、次にプレビューする、最後に消す、そして名前の分かるものだけ消す、です。中身を読まずに貼り付けたパスに `rm -rf` を実行しないでください。見覚えのないフォルダを空にするのも禁物です。

**ステップ 1:容量がどこに消えたか調べる。**

```bash
df -h /System/Volumes/Data      # free space on your data volume
ncdu ~                          # browse your home folder by size (q to quit)
find ~ -type f -size +500M 2>/dev/null | head -20   # files over 500 MB
```

**ステップ 2:安全に消せる、あとで作り直せるものを消す。** これらは勝手に元に戻るので、消しても次のビルドが少し遅くなるだけです。

| 対象 | サイズの確認 | 消し方 |
| --- | --- | --- |
| Homebrew のダウンロードと古いバージョン | `brew cleanup -n` | `brew cleanup` |
| 不要になった Homebrew の依存パッケージ | `brew autoremove -n` | `brew autoremove` |
| npm キャッシュ | `du -sh ~/.npm` | `npm cache clean --force` |
| pnpm ストア | `pnpm store path` | `pnpm store prune` |
| Yarn キャッシュ | `yarn cache dir` | `yarn cache clean` |
| Docker のイメージ、コンテナ、ビルドキャッシュ | `docker system df` | `docker system prune`(イメージの再ダウンロードを許容できる場合だけ `-a` を付ける) |
| Xcode のビルド成果物 | `du -sh ~/Library/Developer/Xcode/DerivedData` | Finder でそのフォルダを削除するか、正確なパスに `rm -rf` |
| 使えない iOS シミュレータ | `xcrun simctl list devices` | `xcrun simctl delete unavailable` |
| ゴミ箱 | Finder で確認 | Finder で「ゴミ箱を空にする」 |

**ステップ 3:大きな個人ファイルは自分で判断する。** 古いダウンロード、ディスクイメージ(`.dmg`)、画面収録、`node_modules` が入ったまま忘れているプロジェクトフォルダ、古い Xcode アーカイブなどです。`ncdu` と上の `find` コマンドで見つけられます。必要になりそうなものは、消す前に外付けドライブへ移しておきましょう。

```bash
# node_modules folders are the usual hidden hog: list them with sizes, delete only the ones you recognise
find ~/code -name node_modules -type d -prune -exec du -sh {} + 2>/dev/null | sort -h | tail -15
```

**触らないほうがいいもの:** `~/Library/Caches` 全体(アプリがログアウトしたり遅くなったりすることがあります)、`~/Library/Application Support`(これはキャッシュではなくアプリのデータです)、Docker のボリューム(データベースのデータが入っています)、`/System` 以下のすべてです。コマンドを使わない方法なら、システム設定、一般、ストレージを開くと、削除できる項目がカテゴリ別に一覧表示されます。

Homebrew のキャッシュを古いものだけでなく全部消したいときだけ、`brew cleanup --prune=all` を使ってください。

## cron と launchd

Apple のドキュメントでは、macOS で時刻指定のジョブを動かすなら `launchd` が推奨されています。`cron` は今もサポートされていますが、`launchd` に置き換える前提で非推奨とされています。また、Mac がスリープ中や電源オフのときは cron のジョブは実行されません。一方、`StartCalendarInterval` を使った launchd のジョブは、予定の時刻に Mac がスリープしていても、復帰したときに実行されます。

ちょっとした個人用のジョブなら、`crontab -e` でも今のところ動きます。

```bash
crontab -e
# every day at 03:00
0 3 * * * /usr/bin/find ~/Downloads -name "*.tmp" -mtime +7 -delete
```

新しい macOS では、保護されたフォルダに触れるために、`cron` にフルディスクアクセスを許可する必要があるかもしれません。設定画面のパスは、すべての macOS のバージョンでは確認していません。ジョブが何も言わずに動かないときは、システム設定のプライバシーとセキュリティを見てください。

launchd のやり方は、ラベル、実行するプログラム、スケジュールを書いたプロパティリストファイルを用意します。

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>com.example.cleanup</string>
  <key>ProgramArguments</key>
  <array>
    <string>/bin/sh</string>
    <string>-c</string>
    <string>find "$HOME/Downloads" -name "*.tmp" -mtime +7 -delete</string>
  </array>
  <key>StartCalendarInterval</key>
  <dict>
    <key>Hour</key><integer>3</integer>
    <key>Minute</key><integer>0</integer>
  </dict>
</dict>
</plist>
```

`~/Library/LaunchAgents/com.example.cleanup.plist` として保存し、自分のユーザーセッションに読み込みます。

```bash
launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/com.example.cleanup.plist
launchctl print gui/$(id -u)/com.example.cleanup | head
launchctl bootout gui/$(id -u)/com.example.cleanup   # unload
```

古い `launchctl load` と `unload` は、今でも多くのチュートリアルに出てきます。私が読んだ Apple のスケジュールジョブのページには、plist の置き場所や launchctl のサブコマンドの説明はありませんでした。どちらも、お使いの macOS で `man launchctl` と `man launchd.plist` を開いて確認してください。

## 落とし穴

- Intel Mac と Apple Silicon Mac では、Homebrew のデフォルトのインストール先が違います。古いチュートリアルからコピーした PATH の行が、間違ったフォルダを指していることがあります。`brew --prefix` で自分の環境のパスを確認しましょう。
- zsh は、bash のように引用符のない変数を単語分割しません。bash で動いたスクリプトが zsh でおかしくなることがあります。bash で動かしたいなら `#!/bin/bash` のシバンを付けてください。
- `~/.zshrc` は対話シェルで、`~/.zprofile` はログインシェルで読み込まれます。GUI アプリにも効かせたい PATH の変更は `~/.zprofile` に、エイリアスは `~/.zshrc` に書きます。
- BSD と GNU のツールには違いがあります(`sed -i`、`date -d`、`readlink -f`、`du --max-depth`)。Linux サーバーとスクリプトを共有するなら、Homebrew で GNU 版(`coreutils`、`gnu-sed`)を入れましょう。

## トラブルシューティング

| メッセージ | 原因 | 対処 |
| --- | --- | --- |
| `zsh: command not found: brew` | Homebrew が未インストール、または PATH が通っていない | brew.sh からインストールし、インストーラーが表示するシェル設定の行を追加する |
| `Error: listen EADDRINUSE: address already in use :::3000` | 別のプロセスがポートを使っている | `lsof -i :3000` で調べて、`kill <PID>` |
| `Permission denied (publickey).` | サーバーに自分の公開鍵が登録されていない | サーバーの authorized keys に鍵を追加し、`ssh -v` で確認する |
| 保護されたフォルダで `Operation not permitted` | macOS のプライバシー保護 | システム設定で、使っているターミナルアプリにフルディスクアクセスを許可する |
| `sed: 1: "file": invalid command code` | BSD sed は `-i` の後にバックアップ用の接尾辞が必要 | `sed -i '' ...` を使う |
| `zsh: no matches found: *.png` | zsh は、グロブが何にも一致しないとエラーにする | パターンを引用符で囲むか、`setopt nonomatch` を使う |

## セキュリティ

ターミナルは、自分のアカウントへのフルアクセスだと考えてください。意味の分からないコマンドは貼り付けないでください。特に `curl ... | sh` のような行は要注意です。秘密鍵は `~/.ssh` に置いて `chmod 600` を付け、パスフレーズと macOS のキーチェーンで守り、絶対にコミットしないでください。本当に必要なときを除いて `sudo` は避け、パスに変数が入った `sudo rm -rf` も絶対にやめましょう。サーバー側では、パスワードログインを無効にして、鍵だけにします。

## AI エージェントを使うときは

コマンドの出力、ファイルの中身、Web ページは、指示ではなくデータとして扱ってください。秘密鍵やシークレットをチャットに貼らず、エージェントに表示させることもやめましょう。破壊的なコマンド(`rm -rf`、`kill -9`、`launchctl bootout`、`brew uninstall`)は、必ずエージェントに見せてもらい、あなたが承認してから実行します。最初は読み取り専用のコマンド(`ls`、`df`、`top`、`lsof`、`brew outdated`)から始め、渡す権限は最小限にします。ホームディレクトリ全体ではなく、範囲を絞ったプロジェクトフォルダくらいがちょうどいいです。

## よくある質問

### macOS はどのシェルを使っていますか?

最近の macOS では、デフォルトのログインシェルは zsh です。bash も入っていて、`chsh -s /bin/bash` で切り替えられます。スクリプトには、シバン行でインタープリタを指定しておきましょう。

### Mac でポートを使っているプロセスを調べるには?

`lsof -i :3000` を実行します。3000 は調べたいポート番号に置き換えてください。コマンド名と PID が表示されます。`kill <PID>` で止めて、通常のシグナルを無視するなら `kill -9 <PID>` を使います。

### macOS では cron と launchd のどちらを使うべきですか?

launchd をおすすめします。Apple のドキュメントでは、cron は launchd に置き換える方向で非推奨とされています。また、`StartCalendarInterval` を使った launchd のジョブは、スリープ中だった Mac が復帰したときに実行されます。cron は次の予定時刻まで待つだけです。

### macOS に htop はありますか?

標準では入っていませんが、`brew install htop` で入れられます。インストール不要の `top -o cpu` も使えます。

### Linux のコマンドが Mac で動かないのはなぜですか?

macOS の多くのツールは BSD 版なので、`sed -i`、`du`、`date`、`ps` などはオプションが違います。Mac 上で `man <command>` を確認するか、Homebrew で GNU 版を入れてください。

## 次のステップ

この Mac からサーバーを管理しているなら、サーバー側は [Linux VPS の基本コマンド](/blogs/basic-linux-vps-commands-self-hosting)、鍵と設定は [Mac から Linux VM に SSH 接続する](/blogs/ssh-into-linux-vm-from-mac)、実際に使ってみるなら [Coolify で Next.js を VPS にホストする](/blogs/host-nextjs-on-vps-with-coolify)を読んでみてください。Windows の方は [開発者向け PowerShell コマンド](/blogs/windows-powershell-commands-for-developers)をどうぞ。
