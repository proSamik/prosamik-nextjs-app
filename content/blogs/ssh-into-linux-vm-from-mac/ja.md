---
title: MacからLinux VMにSSHで接続する方法
seoTitle: MacからLinux VMにSSH接続する手順|鍵認証とトンネル
description: Ubuntu に OpenSSH を入れ、VM の IP を調べて、Mac から ed25519 鍵でログイン。sshd の設定強化と、localhost 待ち受けの MCP サーバーへのトンネルまで解説します。
category: リモートアクセス
publishedAt: 2026-11-18T01:33:18+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 11
readTime: 8 min
primaryKeyword: mac から linux ssh
keywords: [mac linux vm ssh 接続, ubuntu openssh-server, ssh-copy-id mac, ssh トンネル mcp, utm ubuntu ssh, ssh config mac]
related: [linux-mcp-server-ubuntu-desktop-control, utm-mcp-server-linux-test-automation, ssh-into-windows-vm-from-mac, rdp-from-mac-to-linux]
subclipBlurb: Subclip は MCP サーバーにも接続できる AI 動画エディタです。リモート Linux 操作のターミナルとデスクトップの画面録画を、短い解説動画にまとめるときに便利です。
rankizzBlurb: Rankizz は検索順位と AI 検索での引用を、Web アプリ・REST API・MCP でトラッキングします。こうしたハウツー記事が見つけてもらえているか確認できます。
---

この記事では、まっさらな Ubuntu マシンから、Mac で `ssh linux-vm` と打つだけで入れる状態まで持っていきます。パスワードなし、鍵認証、さらに localhost でしか待ち受けない MCP サーバーへの SSH トンネルまで作ります。UTM のゲスト、ほかの VM、専用の Ubuntu マシンのどれでも使えます。

コマンドは Ubuntu の OpenSSH ドキュメントと標準的な OpenSSH ツールに基づいていて、2026-11-17 に確認しました。Linux VM では自分で実行していません。実際に試したのは Windows 11 の UTM ゲストへの SSH で、その内容は [MacからWindows VMにSSHで接続する方法](/blogs/ssh-into-windows-vm-from-mac) にまとめています。

![図:Mac では MCP クライアントか curl が http://127.0.0.1:5200/mcp を呼びます。ssh -N -L が Mac のポート 5200 を、ポート 22 の SSH 経由で Ubuntu VM の ssh.service へ転送します。ssh.service はドロップインファイルで PasswordAuthentication no を設定したあと鍵だけを受け付けます。トンネルの先は VM のループバック 127.0.0.1:5200 で、そこで computer-use-linux が Bearer トークン付きで待ち受けます。ネットワークから届くのはポート 22 だけです。](https://cdn.prosamik.com/blogs/ssh-into-linux-vm-from-mac/ssh-linux-vm-localhost-tunnel-diagram-20261214.webp)

## 結論

1. Ubuntu 側で `sudo apt install -y openssh-server && sudo systemctl enable --now ssh` を実行する
2. IP を調べる: `ip -br addr`
3. Mac 側で `ssh-keygen -t ed25519` を実行し、続けて `ssh-copy-id user@IP`
4. `ssh user@IP` でログインする
5. `/etc/ssh/sshd_config.d/` にファイルを置いて、パスワードログインを無効にする
6. MCP サーバーへのトンネル: `ssh -N -L 5200:127.0.0.1:5200 user@IP`

## ステップ 1: Ubuntu に SSH サーバーを入れる

Ubuntu Desktop には SSH サーバーが入っていないことがあります。インストールして、起動時に立ち上がるようにします。Ubuntu ではサービス名が `sshd` ではなく `ssh` なので注意してください。

```bash
sudo apt update
sudo apt install -y openssh-server
sudo systemctl enable --now ssh
systemctl status ssh --no-pager
```

`active (running)` と表示されれば OK です。あとでログインしたときに `Connection refused` と出るなら、原因はたいていこのステップです。

## ステップ 2: VM の IP アドレスを調べる

```bash
ip -br addr
```

状態が `UP` で、`192.168.x.x/24` のようなアドレスが付いている行を探します。UTM の Shared Network なら、ゲストは基本的に `192.168.x.x` になります。自分の Windows ゲストもプライベートな `192.168.x.x` でした。Mac 側で `utmctl ip-address "Ubuntu"` を実行する方法もあり、UTM のドキュメントにも載っていますが、出力形式までは確認できていません。UTM のネットワークのページによると、Shared Network ではホストとゲストが直接通信できます。Host Only だとインターネットには出られず、Bridged だと VM が LAN に参加します。

## ステップ 3: Mac から SSH で入る

macOS には最初から `ssh` が入っています。ユーザー名は Ubuntu で作ったものを使います。

```bash
ssh <user>@<vm-ip>
```

初回接続では、フィンガープリントの確認が出ます。`Are you sure you want to continue connecting (yes/no/[fingerprint])?` と聞かれたら `yes` と入力します。そのあとパスワードを入力すると、Ubuntu のシェルプロンプトが出ます。

## ステップ 4: 鍵認証に切り替える

鍵はパスワードより安全で、ツールがプロンプトなしで接続できるようになります。Ubuntu のドキュメントも ed25519 をすすめています。

Mac 側で実行します。

```bash
ssh-keygen -t ed25519 -C "mac-to-linux-vm"
ssh-copy-id <user>@<vm-ip>
ssh <user>@<vm-ip>
```

最後のコマンドは、アカウントのパスワードを聞かれずにログインできるはずです。鍵にパスフレーズを設定していれば、そちらは聞かれることがあります。それでもパスワードを聞かれるなら、VM 側の `~/.ssh/authorized_keys` に他のユーザーの書き込み権限がないか確認してください。`chmod go-w ~/.ssh/authorized_keys` で外せます。

## ステップ 5: `~/.ssh/config` に短い別名を付ける

```text
Host linux-vm
    HostName <vm-ip>
    User <user>
    IdentityFile ~/.ssh/id_ed25519
    ServerAliveInterval 30
```

これで `ssh linux-vm` と打つだけで接続できます。UTM のゲストは再起動すると IP が変わることがあるので、タイムアウトしたら `HostName` を更新してください。

## ステップ 6: scp と rsync でファイルをコピーする

```bash
scp ./app-build.tar.gz linux-vm:~/
rsync -avz --progress ./testdata/ linux-vm:~/testdata/
scp linux-vm:~/shots/final.png ./
```

`rsync` は変更があったファイルしか送らないので、テストデータを何度も送り直すときに向いています。どちらも同じ SSH 鍵を使います。

## ステップ 7: ファイアウォールは必要なときだけ開ける

Ubuntu では `ufw` が無効のことが多いです。まず状態を確認します。

```bash
sudo ufw status
```

`active` になっていたら、ほかの操作より先に SSH を許可してください。そうしないと、自分が締め出されることがあります。

```bash
sudo ufw allow OpenSSH
```

SSH トンネルを使えば、MCP 用のポートを開ける必要はまったくありません。

## ステップ 8: 鍵でログインできたらパスワードログインを無効にする

別のターミナルで鍵ログインを確認してから行ってください。Ubuntu のドキュメントでは、ドロップインファイルを使います。Ubuntu は先頭で `sshd_config.d/*.conf` を読み込み、OpenSSH は最初に読んだ値を使うので、`sshd_config` よりこちらが優先されます。

```bash
echo "PasswordAuthentication no" | sudo tee /etc/ssh/sshd_config.d/50-no-password.conf
sudo sshd -t
sudo systemctl restart ssh
```

設定に問題がなければ、`sshd -t` は何も表示しません。新しいログインが成功するまでは、今のセッションを閉じないでください。必要に応じて、`PermitRootLogin no` や `AllowUsers <user>` の行も追加できます。

## ステップ 9: localhost の MCP サーバーにトンネルをつなぐ

デスクトップ操作用の MCP サーバーは、VM 内の `127.0.0.1` で待ち受けるようにします。ローカルポートフォワードを使えば、ネットワークに何も公開せずに Mac から届きます。たとえば `computer-use-linux` を `--listen 127.0.0.1:5200` で起動している場合は([セットアップはこちら](/blogs/linux-mcp-server-ubuntu-desktop-control))、Mac で次のコマンドを実行します。

```bash
ssh -N -L 5200:127.0.0.1:5200 linux-vm
```

`-N` はリモートコマンドを実行しない指定で、`-L` は Mac のポート 5200 を VM のループバックのポート 5200 に転送します。実行したままにしておきます。別の Mac ターミナルで次を実行します。

```bash
curl -i http://127.0.0.1:5200/mcp
```

アップストリームの説明では、Bearer トークンなしのリクエストは `401` を返します。これでトンネルがサーバーに届いていると確認できます。あとは MCP クライアントの接続先を `http://127.0.0.1:5200/mcp` にして、Bearer ヘッダーを付けます。毎回の入力を省きたいなら、`linux-vm` のホスト設定に `LocalForward 5200 127.0.0.1:5200` を追加して、`ssh -N linux-vm` で起動できます。

原理的には、`ssh user@host computer-use-linux mcp` を stdio の起動コマンドとして使うこともできます。ただ、デスクトップ操作用のサーバーはデスクトップセッションの `DISPLAY` と D-Bus の環境変数を必要とするので、動くかどうかは確認できていません。

## トラブルシューティング

| 症状 | 原因 | 対処 |
|---|---|---|
| `ssh: connect to host <vm-ip> port 22: Connection refused` | `openssh-server` が未インストール、または停止中 | `sudo apt install openssh-server`、`sudo systemctl enable --now ssh` |
| `ssh: connect to host ... port 22: Operation timed out` | IP の間違い、VM が停止中、または `ufw` がブロック | `ip -br addr` で再確認、`sudo ufw allow OpenSSH` |
| `Unit ssh.service could not be found` | `openssh-server` が未インストール | `sudo apt install openssh-server`(Ubuntu ではユニット名が `ssh`) |
| `Permission denied (publickey)` | 鍵が未登録、またはパーミッションが不正 | `ssh-copy-id`、`chmod 700 ~/.ssh`、`chmod 600 ~/.ssh/authorized_keys` |
| `REMOTE HOST IDENTIFICATION HAS CHANGED!` | VM を作り直した、または IP が再利用された | `ssh-keygen -R <vm-ip>` を実行して、再接続 |
| `bind [127.0.0.1]:5200: Address already in use` | ローカルのポートが使用中 | 別のローカルポートを使う(例: `-L 5201:127.0.0.1:5200`) |
| トンネルは張れたが `curl` が固まる | MCP サーバーが起動していない | デスクトップセッションで起動する |
| 設定強化のあとログインできない | パスワード認証が無効で、使える鍵もない | UTM の VM コンソールからドロップインファイルを直す |

## セキュリティ

SSH はシェルへのフルアクセスなので、しっかり固めてください。その先にデスクトップ操作用の MCP があれば、クリックや入力、ファイルの読み取りもできてしまいます。

- 使い捨てのユーザーと、ロールバックできるスナップショットかクローンを使う。
- 本物の SSH 鍵、クラウドの認証情報、ブラウザのセッションは VM に置かない。
- 鍵でログインできるようになったら、パスワードログインを無効にする。鍵にはパスフレーズを付ける。
- ポート 22 も MCP のポートも、ルーター経由やインターネットには転送しない。
- MCP サーバーは `127.0.0.1` にバインドして、`-L` 経由でだけ接続する。
- `-L 0.0.0.0:...` や `-g` は使わない。転送したポートがネットワークに公開されてしまう。

## よくある質問

### MacからLinux VMにSSHで接続するには?
VM に `openssh-server` を入れ、`ip -br addr` で IP を調べて、macOS のターミナルで `ssh user@IP` を実行します。鍵ログインへの切り替えには `ssh-copy-id` を使います。

### Ubuntu の SSH サービス名は?
`ssh`(`ssh.service`)です。Ubuntu 公式のドキュメントと同じく、`sudo systemctl enable --now ssh` を使います。

### UTM の VM が 192.168.x.x のアドレスになるのはなぜ?
UTM の Shared Network モードでは、ホストが直接ルーティングするネットワークにゲストが入ります。この範囲はその典型です。UTM のドキュメントにモードの説明はありますが、範囲までは書かれていません。

### localhost の MCP サーバーに Mac から届きますか?
届きます。`ssh -N -L 5200:127.0.0.1:5200 user@IP` を実行すると、Mac 側のクライアントは `http://127.0.0.1:5200/mcp` に接続できます。

### パスワードログインは残しておくべき?
鍵でログインできるようになったら無効にしてください。`ssh` を再起動する前に、新しいセッションで接続できるか確認します。

## 次のステップ

サーバーのセットアップは [Linux MCP サーバーのガイド](/blogs/linux-mcp-server-ubuntu-desktop-control)、または [UTM のガイド](/blogs/utm-mcp-server-linux-test-automation)を参照してください。デスクトップを自分の目で見たいなら、[MacからLinuxへのRDP接続](/blogs/rdp-from-mac-to-linux)が使えます。

こうしたガイドを書いているなら、[Rankizz](rankizz:inline-guide-tracking) で検索順位と AI 検索での引用をトラッキングできます。
