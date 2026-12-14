---
title: MacからRDPでLinuxを操作する方法
seoTitle: MacからLinuxデスクトップをRDPで操作する方法|xrdp+XFCE
description: Ubuntuに xrdp と XFCE を入れ、macOS の Windows App から接続する手順をまとめました。黒い画面の対処法と、GNOME Remote Desktop や VNC を選ぶ場面も紹介します。
category: リモートアクセス
publishedAt: 2026-11-18T01:33:26+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 12
readTime: 10 min
primaryKeyword: リモートデスクトップ mac linux
keywords: [mac から linux rdp, xrdp ubuntu, windows app mac linux, xrdp xfce, xrdp 黒い画面, gnome remote desktop]
related: [vnc-vs-rdp, ssh-into-linux-vm-from-mac, linux-mcp-server-ubuntu-desktop-control, virtual-machine-mcp-server-linux-test-automation]
subclipBlurb: Subclip は MCP サーバーをつなげられる AI 動画エディタです。リモートの Linux デスクトップを録画して、短いデモ動画やバグ報告用のクリップに編集できます。
rankizzBlurb: Rankizz は、キーワード順位と AI 検索での引用を Web アプリ、REST API、MCP で追跡できます。リモートアクセスの解説記事が見つけてもらえているか確認できます。
---

この記事では、Mac から RDP で Ubuntu のデスクトップを表示して操作する方法を紹介します。Ubuntu に `xrdp` と XFCE を入れ、Microsoft の Windows App で接続し、よくある黒い画面を直すところまでです。画面のない Ubuntu マシンにデスクトップを用意して、MCP サーバー経由でエージェントに操作させたいときにも、いちばん手軽な方法です。

コマンドは Ubuntu と xrdp の公式ドキュメントやコミュニティの解説を元にしていて、2026-11-17 に確認しました。ただし、この構成を Linux で実際に動かしたわけではありません。確認できていない項目は、その旨を書いています。

![図:Mac の Windows App が <vm-ip> で PC を追加し、TCP 3389 の RDP で Ubuntu の xrdp サービスに接続します。xrdp は xfce4-session を書いた ~/.xsession を読み、ログインごとに新しい X11 の XFCE セッションを起動します。そこでデスクトップ操作用の MCP サーバーを動かせます。補足として、別のネットワークからは ssh -N -L 3390:127.0.0.1:3389 でトンネルし、黒い画面になったら GNOME ではなく XFCE を使い、ローカルのセッションからログアウトします。](https://cdn.prosamik.com/blogs/rdp-from-mac-to-linux/rdp-mac-ubuntu-xrdp-xfce-diagram-20261214.webp)

## 先に結論

1. Ubuntu 側で `sudo apt install -y xfce4 xfce4-goodies xrdp` を実行します。
2. `echo "xfce4-session" > ~/.xsession`
3. `sudo adduser xrdp ssl-cert && sudo systemctl enable --now xrdp && sudo systemctl restart xrdp`
4. `ufw` が有効な場合だけ、ポート 3389 を開けます。`sudo ufw allow 3389/tcp`
5. Mac で Windows App を開き、Add PC を選んで Ubuntu の IP を入力し、Ubuntu のユーザー名とパスワードでサインインします。
6. そのユーザーが、物理画面やコンソールにもログインしていないことを確認します。

## 用意するもの

必要なのは、パスワードを設定したユーザーがいる Ubuntu マシン、その IP アドレス(`ip -br addr` で確認できます)、同じネットワークにいる Mac です。UTM のゲストを Shared Network で動かしている場合は、たいてい `192.168.x.x` のアドレスになります。SSH でつなげると([MacからLinux VMにSSHで接続する方法](/blogs/ssh-into-linux-vm-from-mac))、Mac のターミナルからコマンドをコピペできるので楽です。

クリップボードや解像度の自動調整まで含めて、普通のアプリのように使いたいなら RDP が向いています。いま物理画面に出ているセッションをそのまま見たい場合は、下の VNC の節を読んでください。

## ステップ1:xrdp と軽量デスクトップをインストールする

xrdp は、Linux 向けのオープンソースの RDP サーバーです。ログインのたびに新しい X11 デスクトップセッションを起動します。そのため、XFCE のような軽いデスクトップを使うと安定します。Microsoft の Ubuntu リモートデスクトップ向けガイドでも、XFCE と xrdp の組み合わせが使われています。

```bash
sudo apt update
sudo apt install -y xfce4 xfce4-goodies xrdp
```

インストール中に `lightdm` か `gdm3` を聞かれたら、どちらを選んでも大丈夫です。xrdp はリモートセッションでログインマネージャーを使いません。

## ステップ2:xrdp に XFCE を起動させる

```bash
echo "xfce4-session" > ~/.xsession
```

これは root ではなく、リモートからログインするユーザーで実行してください。xrdp のデフォルトの `startwm.sh` は、最初に `~/.xsession` を探します。GNOME を使いたい場合は、Xorg ベースのセッションにします。ただ、xrdp で GNOME を使うと、黒い画面や余計なダイアログが出やすいので、まず XFCE で動くようにしてから試すのがおすすめです。

## ステップ3:証明書の権限を直してサービスを起動する

xrdp は `/etc/ssl/private` の下にある TLS 鍵を読み込みます。`xrdp` ユーザーを `ssl-cert` グループに追加するのが定番の対処法で、Ubuntu 向けの xrdp 解説の多くでも同じ手順です。

```bash
sudo adduser xrdp ssl-cert
sudo systemctl enable --now xrdp
sudo systemctl restart xrdp
systemctl status xrdp --no-pager
```

`active (running)` と出ていれば OK です。サーバーは TCP 3389 で待ち受けます。

## ステップ4:ファイアウォールが有効なら穴を開ける

```bash
sudo ufw status
sudo ufw allow 3389/tcp
```

`ufw` が `inactive` と出た場合は、2 つ目のコマンドは不要です。可能であれば、`sudo ufw allow from <mac-ip> to any port 3389 proto tcp` のように、Mac のアドレスだけに絞ってください。UTM の Shared Network では、Mac は仮想ネットワークのホスト側にあたりますが、そのアドレスまでは確認していません。使う前に、Mac で `ipconfig getifaddr` などを実行して、実際のアドレスを調べてください。

## ステップ5:Mac の Windows App で接続する

Windows App は、Microsoft Remote Desktop の後継にあたる macOS 向けアプリです。Microsoft の概要ページには、macOS 版の Windows App でリモート PC に接続できること、リモート PC なら、サインインなしで使えることが書かれています。ただ、Microsoft が公式に案内しているのは Windows 機器への接続です。Linux の xrdp につなぐのは標準的な RDP の使い方ですが、Microsoft は公式に説明していません。公式サポートではなく、コミュニティで動作が確認されている使い方と考えてください。

1. Mac App Store から Windows App をインストールします。
2. `+` をクリックして、Add PC を選びます。
3. PC name に Ubuntu の IP を入力します(`ip -br addr` で調べた `<vm-ip>` です)。
4. 保存して、できたエントリをダブルクリックします。
5. 初回は証明書の警告が出るので、許可します。
6. xrdp のログイン画面で `Xorg` を選び、Ubuntu のユーザー名とパスワードを入力します。

XFCE のデスクトップが表示されれば成功です。初回ログインは数秒かかることがあります。

## ステップ6:クリップボードと解像度を整える

クリップボードと動的な解像度は、RDP のチャンネルで処理されます。Windows App のデバイス設定で、クリップボードのリダイレクトと、動的解像度などの解像度オプションを確認してください。Microsoft の概要ページでも、カスタム解像度と動的解像度が Windows App の機能として挙げられています。クリップボードが効かなくなったら、一度ログアウトしてログインし直します。クリップボード用のヘルパーはセッションごとに動いているためです。

## 代わりに GNOME Remote Desktop を使う(Ubuntu 24.04 以降)

新しい Ubuntu には `gnome-remote-desktop` が入っています。いまのデスクトップをそのまま共有することも、リモートログインを提供することもできます。GNOME 46 の設定は、Settings、System、Remote Desktop の順に開きます。Remote Login は、システムサービスとして動き、RDP だけで使えます。

ヘッドレスでのリモートログインは、まだ不安定です。gnome-remote-desktop の Launchpad には、Windows の `mstsc` からヘッドレス RDP に接続すると黒い画面で終わるバグ(LP #2141992)と、24.04 で画面が真っ白になるバグ(LP #2089611)が報告されています。2026 年 1 月のパッケージ更新 `gnome-remote-desktop 46.3-0ubuntu1.2` で、永続的なヘッドレスセッションがバックポートされたという報告もあります。ただ、これらは私自身では試していません。サーバー用途なら、いまのところ xrdp と XFCE のほうが予測しやすい選択です。

## VNC を選ぶとき

物理画面に映っているものをそのまま見たいときや、ターゲットが Wayland で変えられないときは、VNC を選びましょう。xrdp の RDP は、デフォルトでユーザーごとに別のセッションを作ります。VNC はたいてい 1 つのデスクトップをそのまま映します。2 つの違いは [VNC と RDP の比較](/blogs/vnc-vs-rdp)で詳しく書きました。

## エージェントで試す

ログインできるようになれば、同じセッションでデスクトップ操作用の MCP サーバーを動かせます。ディスプレイは xrdp のセッション内にあるので、サーバーもそのセッション内のターミナルから起動してください([Linux MCP サーバーのセットアップ](/blogs/linux-mcp-server-ubuntu-desktop-control))。そのうえで、エージェントにこう頼みます。

```text
Using the linux-vm MCP server:
1. Call get_app_state and take a screenshot.
2. List windows and tell me which desktop environment is running.
3. Open the file manager and create a folder named rdp-test on the Desktop.
4. Take a screenshot and report pass or fail.
```

バグ報告用に実行の様子を録画したいなら、[Subclip](subclip:inline-remote-session-clip) が便利です。MCP サーバーをつなげられる AI 動画エディタで、画面録画を短いクリップに編集できます。

## トラブルシューティング

| 症状 | 原因 | 対処 |
|---|---|---|
| ログイン後に黒い画面になり、そのまま切断される | セッションの起動に失敗している、またはデスクトップが GNOME | `~/.xsession` で XFCE を使う。`~/.xsession-errors` と `/var/log/xrdp-sesman.log` を確認 |
| ローカルでもログインしているときだけ黒い画面になる | 同じユーザーがコンソールにすでにログインしている | ローカルのセッションからログアウトするか、別のユーザーを使う |
| 接続できない、またはタイムアウトする | xrdp が動いていない、IP が違う、または `ufw` が 3389 を止めている | `systemctl status xrdp`、`sudo ufw allow 3389/tcp` |
| ログイン画面は出るが、認証がループする | パスワードの間違い、または `~/.xsession` の所有者が別のユーザー | 正しいユーザーで `.xsession` の手順をやり直す |
| `Oh no! Something has gone wrong`(GNOME) | xrdp の環境で GNOME セッションを起動できない | XFCE を使う。このメッセージはよく報告されているが、私は再現していない |
| 「Authentication required to create a color managed device」というプロンプトが何度も出る | polkit の colord ルール | Ubuntu の xrdp でよく報告されている。polkit のルールで直るが、私は未確認 |
| xrdp のログに証明書や鍵の権限エラーが出る | `xrdp` が TLS 鍵を読めない | `sudo adduser xrdp ssl-cert` を実行して xrdp を再起動 |
| クリップボードが同期されない | セッションのヘルパーが止まっている | ログアウトして入り直す。Windows App のクリップボード設定を確認 |

## セキュリティ

RDP はフルのインタラクティブなログインを公開することになります。その中で動くデスクトップ操作用の MCP サーバーは、クリックも入力もファイルの読み取りもできてしまいます。どちらも外には出さないでください。

- 復元できるスナップショットを取った VM で、使い捨ての Ubuntu ユーザーを使います。
- ルーターでポート 3389 を転送したり、インターネットに公開したりしないでください。RDP は攻撃の標的になりやすいです。
- ネットワークをまたいで使うなら、トンネルを使います。`ssh -N -L 3390:127.0.0.1:3389 user@IP` を実行して、Windows App から `127.0.0.1:3390` に接続します。
- 強いパスワードを使い、VM には SSH 鍵、ブラウザのセッション、トークンを置かないでください。
- セッション内の MCP サーバーは `127.0.0.1` にバインドします。

## よくある質問

### MacからLinuxにリモートデスクトップで接続するには?
Ubuntu に `xrdp` を入れて XFCE のセッションを設定し、Mac の Windows App から Ubuntu の IP で接続します。ログインには Ubuntu のユーザー名とパスワードを使います。

### Windows App は xrdp で使えますか?
Windows App は RDP でリモート PC に接続でき、xrdp も RDP を話します。Microsoft が公式に案内しているのは Windows への接続なので、Linux での利用は公式ドキュメントではなく、コミュニティで動作が確認されている使い方です。

### xrdp で黒い画面になるのはなぜ?
よくある原因は、xrdp の中でデスクトップが起動しない(多くは GNOME)か、同じユーザーがローカルでもログインしていることです。`~/.xsession` で XFCE を使い、コンソールのセッションからログアウトしてください。

### xrdp には XFCE と GNOME のどちらを使うべき?
まずは XFCE から始めましょう。軽くて、xrdp のもとでも挙動が読みやすいです。GNOME で動く環境もありますが、黒い画面の報告の多くは GNOME が原因です。

### xrdp はどのポートを使いますか?
TCP 3389 です。`ufw` では信頼できるアドレスだけに開けるか、SSH でトンネルしてください。

## 次のステップ

安全にアクセスするために、[MacからLinux VMにSSHで接続する方法](/blogs/ssh-into-linux-vm-from-mac)とあわせて読んでみてください。エージェントにデスクトップを操作させるなら、[Linux MCP サーバーのガイド](/blogs/linux-mcp-server-ubuntu-desktop-control)がおすすめです。ヘッドレスのテスト環境は[仮想マシンのガイド](/blogs/virtual-machine-mcp-server-linux-test-automation)、プロトコル選びは [VNC と RDP の比較](/blogs/vnc-vs-rdp)で解説しています。

リモートアクセスの解説記事を公開しているなら、[Rankizz](rankizz:inline-guide-tracking) で順位と AI 検索での引用を追跡できます。
