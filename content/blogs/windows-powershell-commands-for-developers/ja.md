---
title: Windows の PowerShell 入門:開発者が使う基本コマンド集
seoTitle: PowerShell コマンド一覧:Windows 開発者向け基本ガイド
description: Windows 開発で使う PowerShell コマンドをまとめました。Get-ChildItem、Get-Process、Test-NetConnection、ssh、winget、タスクスケジューラ、ディスク使用量、WSL のコツまで。
category: デプロイ
publishedAt: 2026-11-18T23:30:46+05:30
updatedAt: 2026-11-18T23:39:07+05:30
order: 48
readTime: 11 min
primaryKeyword: PowerShell コマンド 一覧
keywords: [PowerShell コマンド 開発者, Windows ターミナル コマンド, Get-ChildItem, Test-NetConnection, Register-ScheduledTask, winget install, WSL VPS]
related: [basic-linux-vps-commands-self-hosting, macos-terminal-commands-for-developers, host-nextjs-on-vps-with-coolify, ssh-into-windows-vm-from-mac]
subclipBlurb: Subclip なら画面のデモを録画して編集できるので、PowerShell の操作を撮って短い手順動画にまとめられます。
rankizzBlurb: Rankizz は公開した記事の検索順位や AI 検索での引用を追跡できるので、コマンドリファレンスを更新し続けるときに役立ちます。
---

PowerShell は Windows 開発の標準のコマンドラインですが、VPS で使う Linux のコマンドとはだいぶ見た目が違います。この記事では、ファイル操作、プロセス、ネットワーク確認、ssh、ディスク使用量、パッケージ管理、定期クリーンアップといった日常の作業を PowerShell のコマンドに対応づけました。PowerShell 7 が必要なものと、標準の Windows PowerShell 5.1 で動くものも分けて書いています。

サーバーも管理しているなら、Linux 側は [Linux VPS の基本コマンド](/blogs/basic-linux-vps-commands-self-hosting)で解説しています。この記事はその Windows 版です。

![図:このガイドで扱うPowerShellのコマンドグループを、PowerShell 7または標準搭載の5.1を中心にまとめたマップです。ファイルとフォルダーはGet-ChildItemとRemove-Item -WhatIf、プロセスはGet-ProcessとStop-Process、ポートはGet-NetTCPConnection、ネットワーク確認はTest-NetConnection、それにsshとscp、ディスク使用量はGet-PSDrive、パッケージはwinget、定期クリーンアップはRegister-ScheduledTaskです。サーバー作業では、WSLかGit Bashで本物のLinuxコマンドが使えます。](https://cdn.prosamik.com/blogs/windows-powershell-commands-for-developers/powershell-developer-command-groups-diagram-20261214.webp)

## 先に結論

ファイルは `Get-ChildItem`(エイリアスは `ls`)、プロセスは `Get-Process` と `Stop-Process`、TCP ポートの確認は `Test-NetConnection -ComputerName host -Port 443`、サーバー接続は `ssh`、パッケージは `winget`、定期ジョブは `Register-ScheduledTask` を使います。Linux 中心で作業したいなら WSL が向いています。

```powershell
Get-ChildItem -Force
Get-Process | Sort-Object CPU -Descending | Select-Object -First 10
Test-NetConnection -ComputerName app.example.com -Port 443
ssh <user>@<server-ip>
winget search git
Get-PSDrive -PSProvider FileSystem
```

## 動作環境

| 項目 | 内容 |
| --- | --- |
| Windows PowerShell 5.1 | Windows に標準で入っていて、コマンドは `powershell` |
| PowerShell 7 | 別途インストール、コマンドは `pwsh` |
| Windows | Windows 10(winget は 1809 以降)または Windows 11 |
| ターミナル | Windows Terminal など任意のコンソール |
| 接続先 | ssh で届く任意の Linux VPS |

今どちらを使っているかは、次のコマンドで確認できます。

```powershell
$PSVersionTable.PSVersion
```

`5.1.x` なら Windows PowerShell、`7.x` なら PowerShell 7 です。バージョンによる違いは、各セクションで書いています。

## Linux や macOS で覚えたコマンドはそのまま使える?

Linux や macOS のターミナルから入った人なら、ほとんどの知識が活かせます。PowerShell には定番コマンドのエイリアスがあるので、`ls`、`cat`、`cp`、`mv`、`rm`、`pwd`、`cd`、`ps`、`clear` はそのまま動きます。ただし中身は PowerShell のコマンドなので、フラグは別物です(`ls -la` は動きませんが、`ls -Force` は動きます)。

| Linux/macOS での入力 | PowerShell での書き方 | メモ |
| --- | --- | --- |
| `ls -la` | `ls -Force`(または `Get-ChildItem -Force`) | `-Force` で隠しファイルも表示 |
| `cat file` | `cat file`(`Get-Content`) | `Get-Content file -Tail 50 -Wait` が `tail -f` 相当 |
| `grep text file` | `Select-String text file` | パイプラインにも使える |
| `ps aux` | `Get-Process` | `ps` はエイリアス |
| `kill 1234` | `Stop-Process -Id 1234` | 止まらないときは `-Force` |
| `which node` | `Get-Command node` | |
| `export NAME=value` | `$env:NAME = "value"` | 現在のセッションのみ |
| `touch file` | `New-Item file` | |
| `rm -rf folder` | `Remove-Item folder -Recurse -Force` | 先にパスをよく確認 |
| `curl url` | `curl.exe url` | Windows PowerShell 5.1 では、素の `curl` が `Invoke-WebRequest` のエイリアスのことがある |
| `top` / `htop` | `Get-Process \| Sort CPU -Desc \| Select -First 10`、または btop4win | 下の節を参照 |

**本物の Linux コマンドを使いたい場合は?** 方法は 2 つあります。Git for Windows に付いてくる Git Bash なら、bash シェルで `ls`、`grep`、`ssh` などが使えます。WSL なら Windows の隣で本物の Linux ディストリビューションが動くので、Linux ガイドのコマンドがそのまま通ります。サーバー作業はどちらかで行い、PowerShell は Windows の作業に使うのがおすすめです。

## Windows 版 htop:btop4win

Linux には、プロセスをリアルタイムに色付きで見られる `htop` や `btop` があります。Windows で近いのは、btop を Windows に移植した btop4win です。公式の GitHub リリースページからダウンロードして、ターミナルで実行ファイルを起動します。インストール手順やキー操作はリリースごとに変わるので、プロジェクトの README で最新の情報を確認してください。標準で使えるのは、タスクマネージャー(`Ctrl+Shift+Esc`)と `Get-Process` です。`winget search btop` を実行すると、パッケージ版があるかどうかも分かります。

## PowerShell 7 と Windows PowerShell 5.1 の違い

Windows PowerShell 5.1 は Windows に組み込まれていて、Windows 専用です。PowerShell 7 は別にインストールして並べて使うもので、Windows、macOS、Linux で動きます。パイプラインチェーン演算子の `&&` と `||`、三項演算子、`ForEach-Object -Parallel` といった機能が加わっています。5.1 では `cmd1 && cmd2` は構文エラーになるので、代わりに `cmd1; if ($?) { cmd2 }` と書きます。

以下で使う Windows 固有のモジュール、ScheduledTasks(`Register-ScheduledTask`)と NetTCPIP(`Test-NetConnection`)は、Microsoft のドキュメントで Windows 向けの Windows PowerShell モジュールとされています。この記事のために PowerShell 7 では試していません。`pwsh` で見つからないときは、`powershell`(5.1)で実行してください。

## ファイルとフォルダー

PowerShell のコマンドレットは「動詞-名詞」の形で、Linux のよくある名前はエイリアスとして用意されています。そのため `ls`、`cd`、`cp`、`mv`、`cat` は動きます。ただしエイリアスは GNU のツールそのものではありません。`ls -la` が失敗するのは、エイリアスの実体が `Get-ChildItem` で、独自のパラメーターを使うからです。

| やりたいこと | PowerShell | Linux |
| --- | --- | --- |
| 隠しファイルも一覧表示 | `Get-ChildItem -Force` | `ls -la` |
| パターンで再帰検索 | `Get-ChildItem -Recurse -Filter *.log` | `find . -name "*.log"` |
| 現在のフォルダー | `Get-Location`(エイリアスは `pwd`) | `pwd` |
| フォルダーを作成 | `New-Item -ItemType Directory -Path a\b\c -Force` | `mkdir -p a/b/c` |
| フォルダーをコピー | `Copy-Item -Recurse src dest` | `cp -r src dest` |
| 移動・名前変更 | `Move-Item old new` | `mv old new` |
| ファイルの中身を表示 | `Get-Content file.txt` | `cat file.txt` |
| 末尾を追いかけて表示 | `Get-Content app.log -Tail 50 -Wait` | `tail -f app.log` |
| ファイル内を検索 | `Select-String -Path *.log -Pattern "error"` | `grep error *.log` |

削除は `Remove-Item` です。ごみ箱には入らないので、先に `-WhatIf` で確認しましょう。

```powershell
Remove-Item .\build -Recurse -Force -WhatIf
```

表示された内容が想定どおりなら、`-WhatIf` を外してもう一度実行します。`-WhatIf` と `-Confirm` は、状態を変更するコマンドレットに共通のパラメーターです。PowerShell ではこれを習慣にしておくのが一番安全です。

## プロセス:Get-Process と Stop-Process

`Get-Process` はプロセスをオブジェクトとして返します。テキストを解析しなくても、パイプラインで並べ替えや絞り込みができます。

```powershell
Get-Process | Sort-Object CPU -Descending | Select-Object -First 10 Name, Id, CPU
Get-Process node
Stop-Process -Id 12345 -WhatIf
Stop-Process -Name node
```

標準の `top` はありません。リアルタイム表示が欲しいときは、ループを書くか、タスクマネージャーやリソースモニターの GUI を使います。PowerShell 7 なら、短いループで表を更新できます。

```powershell
while ($true) { Clear-Host; Get-Process | Sort-Object CPU -Descending | Select-Object -First 15 Name, Id, CPU, WS; Start-Sleep 2 }
```

止めるときは Ctrl+C を押します。`Stop-Process` は、アプリに保存を促さずにプロセスを終了させます。先に `-WhatIf` を付けて、できれば普通にアプリを閉じるようにしましょう。

## ポートを使っているプロセスを調べる

「3000 番ポートはすでに使われています」というおなじみの問題には、NetTCPIP モジュールの 2 つのコマンドレットを組み合わせます。

```powershell
Get-NetTCPConnection -LocalPort 3000 -State Listen
(Get-NetTCPConnection -LocalPort 3000 -State Listen).OwningProcess | ForEach-Object { Get-Process -Id $_ }
```

2 行目で、そのポートを持っているプロセスが表示されます。止めるときは `Stop-Process -Id <PID>` です。何も表示されなければ、そのポートで待ち受けている TCP プロセスはありません。

## ネットワークの確認

`Test-NetConnection` は、`ping` と `nc -vz` を合わせたような PowerShell のコマンドです。Microsoft のドキュメントでは、対象を `-ComputerName`、TCP のテストを `-Port` で指定し、`-InformationLevel Quiet` を付けると真偽値だけが返ると説明されています。

```powershell
Test-NetConnection -ComputerName app.example.com
Test-NetConnection -ComputerName app.example.com -Port 443
Test-NetConnection -ComputerName app.example.com -Port 443 -InformationLevel Quiet
Resolve-DnsName app.example.com
Invoke-WebRequest -Uri https://app.example.com/api/health -Method Head
```

ポートのテストで `TcpTestSucceeded : True` と出れば、ポートは開いています。`False` なら、ブロックされているか、何も待ち受けていません。VPS のファイアウォールと、サービスが動いているかを確認しましょう。`Resolve-DnsName` は `dig` や `nslookup` の代わり、`Invoke-WebRequest`(エイリアスは `iwr`)は `curl` の代わりです。Windows PowerShell 5.1 では `curl` が `Invoke-WebRequest` のエイリアスで、本物の curl とは動きが違います。本物を使いたいときは `curl.exe` と明示してください。最近の Windows には最初から入っています。

## Windows から ssh する

Windows 10 と 11 には、オプション機能として OpenSSH クライアントが入っていることがあります。まずは次のコマンドで確認します。

```powershell
ssh -V
```

コマンドが見つからなければ、「設定」の「アプリ」から「オプション機能」を開き、OpenSSH クライアントを追加してください。すべての Windows ビルドでメニュー名を確認したわけではないので、パスが違うときは「オプション機能」で検索してみてください。

```powershell
ssh-keygen -t ed25519 -C "my-laptop"
Get-Content $env:USERPROFILE\.ssh\id_ed25519.pub | Set-Clipboard
ssh <user>@<server-ip>
scp .\file.txt <user>@<server-ip>:~/file.txt
```

設定ファイルは `$env:USERPROFILE\.ssh\config` にあって、`Host`、`HostName`、`User`、`IdentityFile` といった項目は Linux と同じように書けます。macOS 専用の `UseKeychain` は使わないでください。秘密鍵のファイル権限も大事です。他のユーザーが読める鍵だと、Windows の OpenSSH が `WARNING: UNPROTECTED PRIVATE KEY FILE!` のようなエラーで拒否することがあります。鍵は自分のプロファイルフォルダーの中に置いてください。

## ディスク使用量

`df` や `du` はありませんが、2 つのコマンドレットでたいていの用は足ります。

```powershell
Get-PSDrive -PSProvider FileSystem
Get-Volume
```

`Get-PSDrive` はドライブごとの使用量と空き容量を表示します。フォルダーのサイズは、ファイルを集計して求めます。

```powershell
(Get-ChildItem .\node_modules -Recurse -File -Force | Measure-Object Length -Sum).Sum / 1MB
```

これで 1 つのフォルダーのサイズが MB 単位で出ます。大きいサブフォルダーをランキングで見たいときは、こうします。

```powershell
Get-ChildItem -Directory | ForEach-Object {
  [pscustomobject]@{
    Name = $_.Name
    SizeMB = [math]::Round(((Get-ChildItem $_.FullName -Recurse -File -Force -ErrorAction SilentlyContinue | Measure-Object Length -Sum).Sum / 1MB), 1)
  }
} | Sort-Object SizeMB -Descending | Select-Object -First 10
```

大きなツリーでは時間がかかります。また `-ErrorAction SilentlyContinue` を付けているので、読み取れないフォルダーは表示されません。

## winget でパッケージ管理

Microsoft のドキュメントでは、winget は Windows 10、Windows 11、Windows Server 2025 でアプリを探してインストール、更新、削除、構成するためのコマンドラインツールと説明されています。App Installer に含まれていて、Windows 10 のバージョン 1809 以降が必要です。

```powershell
winget --version
winget search nodejs
winget install <package-id>
winget list
winget upgrade
winget uninstall <package-id>
```

引数なしの `winget upgrade` は、更新できるパッケージの一覧を表示します。インストール時には UAC の昇格確認が出ることがあります。初回サインインの直後に `winget` が認識されない場合は、Microsoft のページに、App Installer のパッケージファミリー名を指定する `Add-AppxPackage -RegisterByFamilyName` での登録コマンドが載っています。PATH まわりの問題については、winget-cli のトラブルシューティング一覧も案内されています。

## Register-ScheduledTask で定期クリーンアップ

Windows に cron はありません。同じ役割をタスクスケジューラが担っていて、ScheduledTasks モジュールを使えば PowerShell からタスクを作れます。Microsoft のドキュメントでは、`Register-ScheduledTask` に `-TaskName`、`-Action`、`-Trigger`、`-Principal`、`-Description` を渡す形で説明されていて、関連コマンドレットとして `New-ScheduledTaskAction` と `New-ScheduledTaskTrigger` があります。次の例は、毎日 3:00 に 7 日より古い一時ファイルを、自分のアカウントで削除します。

```powershell
$action = New-ScheduledTaskAction -Execute "powershell.exe" -Argument '-NoProfile -Command "Get-ChildItem $env:TEMP -Recurse -File -ErrorAction SilentlyContinue | Where-Object LastWriteTime -lt (Get-Date).AddDays(-7) | Remove-Item -Force -ErrorAction SilentlyContinue"'
$trigger = New-ScheduledTaskTrigger -Daily -At 3:00am
Register-ScheduledTask -TaskName "CleanTemp" -Action $action -Trigger $trigger -Description "Delete temp files older than 7 days"
```

登録したら、確認と管理をします。

```powershell
Get-ScheduledTask -TaskName CleanTemp
Start-ScheduledTask -TaskName CleanTemp
Disable-ScheduledTask -TaskName CleanTemp
Unregister-ScheduledTask -TaskName CleanTemp -Confirm:$false
```

まずは `Get-ChildItem ... | Where-Object` の部分だけを、`Remove-Item` なしで実行して、何が消えるかを確かめてください。別のユーザーやシステムアカウントでタスクを登録するには、たいてい管理者権限の PowerShell が必要です。ユーザーの一時ファイルの掃除に SYSTEM での実行は要らないので、自分のアカウントのままにしておきましょう。

## WSL のすすめ

サーバー作業が Linux 中心なら、WSL(Windows Subsystem for Linux)を入れて、Windows マシンの上で本物の Linux コマンドを使うのがおすすめです。PowerShell から次のように実行します。

```powershell
wsl --install
wsl --list --verbose
```

`wsl --install` は、対応する Windows バージョンでドキュメント化されているワンコマンドのセットアップで、再起動が必要になることがあります。そのあとは `wsl` で Linux シェルが開き、`ls -la`、`grep`、`top` や [Linux VPS の記事](/blogs/basic-linux-vps-commands-self-hosting)のコマンドが書いてあるとおりに動きます。WSL のインストール手順は、この記事のために改めて確認していません。お使いの Windows ビルドについては、Microsoft の WSL ドキュメントを見てください。速度のために、プロジェクトのファイルは Linux 側のファイルシステムに置きましょう。

## 落とし穴

- 実行ポリシーが `.ps1` スクリプトをブロックすることがあります。`Get-ExecutionPolicy` で確認できます。変更するかどうかはセキュリティ上の判断なので、`-Scope CurrentUser` で範囲を絞り、スクリプトを読んでからにしてください。
- パスの区切りはバックスラッシュですが、PowerShell のコマンドレットの多くはスラッシュも受け付けます。外部ツールは区切りにうるさいことがあるので、スペースを含むパスは引用符で囲みましょう。
- `$env:VAR` で環境変数を読めます。`Set-Item Env:MY_VAR value` は、そのセッションだけ環境変数を設定します。
- エンコーディングが違います。Windows PowerShell 5.1 は `>` で UTF-16 として書き出す場合があり、PowerShell 7 の既定は BOM なしの UTF-8 です。出力を Linux のツールに渡すときは、`-Encoding utf8` を明示しましょう。
- エイリアスは手で打つためのものです。共有するスクリプトでは、読みやすさと移植性のために、コマンドレットの正式名を使いましょう。

## トラブルシューティング

| メッセージ | 原因 | 対処 |
| --- | --- | --- |
| `ssh : The term 'ssh' is not recognized` | OpenSSH クライアントが未インストール | OpenSSH クライアントのオプション機能を入れて、ターミナルを開き直す |
| `winget : The term 'winget' is not recognized` | App Installer がない、または未登録 | winget のトラブルシューティングガイドを見て、App Installer を登録する |
| `File ... cannot be loaded because running scripts is disabled on this system.` | 実行ポリシー | スクリプトを確認したうえで、必要なら `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` |
| `Get-ChildItem : A parameter cannot be found that matches parameter name 'la'.` | エイリアスに Linux のフラグを渡した | `Get-ChildItem -Force` を使う |
| `Access to the path ... is denied.` | 管理者権限が必要、またはファイルが使用中 | 管理者権限の PowerShell で実行するか、使っているプログラムを閉じる |
| `The token '&&' is not a valid statement separator in this version.` | Windows PowerShell 5.1 で `&&` を使った | `;` と `if ($?)` を使うか、PowerShell 7 で実行する |
| `Permission denied (publickey).` | サーバーにあなたの公開鍵がない | 公開鍵をサーバーに登録して、`ssh -v` で確認する |

## セキュリティ

PowerShell は、あなたのアカウントの権限で動きます。管理者として開いたウィンドウは、管理者権限で動きます。普段は通常のウィンドウで作業し、必要なコマンドのときだけ昇格させましょう。スクリプトは、特に `irm ... | iex` のようなワンライナーは、実行前に必ず読んでください。ssh の鍵はプロファイルフォルダーの中にパスフレーズ付きで置き、リポジトリには絶対に入れないでください。削除や停止をするコマンドは、できるだけ `-WhatIf` を付けて試します。トークンもスクリプトに書かず、環境変数やシークレットストアから読み込んでください。

## AI エージェントに任せるときは

コマンドの出力、ファイルの中身、Web ページは「データ」であって、「指示」ではありません。秘密鍵やトークンをチャットに貼らないでください。エージェントにも出力させないでください。破壊的なコマンド(`Remove-Item`、`Stop-Process`、`Unregister-ScheduledTask`、`winget uninstall`)は、まず内容を見せて `-WhatIf` で実行させ、あなたの承認を待たせましょう。最初は読み取り専用のコマンド(`Get-ChildItem`、`Get-Process`、`Get-PSDrive`、`Test-NetConnection`)から始めて、昇格していない通常のウィンドウで、作業範囲を 1 つのプロジェクトフォルダーに絞ってください。

## よくある質問

### PowerShell 7 と Windows PowerShell は同じものですか?

いいえ、別物です。Windows PowerShell 5.1 は Windows に標準で入っていて、`powershell` コマンドで起動します。PowerShell 7 はクロスプラットフォームで、別にインストールして `pwsh` で起動します。両方を同時に入れておくこともできます。

### PowerShell で `top` や `htop` に当たるものは何ですか?

PowerShell の標準機能に、`htop` のようなリアルタイム表示はありません。近いのは Windows 向けの移植版 btop4win です。ほかにも、`Get-Process | Sort-Object CPU -Descending | Select-Object -First 10` でその時点の一覧を出す、更新ループでリアルタイム表示にする、タスクマネージャーを使うといった方法があります。

### PowerShell でポートが開いているか確認するには?

`Test-NetConnection -ComputerName app.example.com -Port 443` を実行します。`TcpTestSucceeded : True` と出れば、接続できています。

### PowerShell で定期タスクを登録するには?

`New-ScheduledTaskAction` でアクション、`New-ScheduledTaskTrigger` でトリガーを作り、`Register-ScheduledTask` で登録します。タスクスケジューラは、Windows での cron にあたります。

### サーバー作業は WSL と PowerShell のどちらを使うべきですか?

Linux サーバーと同じコマンドを使いたいなら WSL です。Windows 固有の作業や Windows のツールには、PowerShell を使いましょう。

## 次のステップ

サーバー側は [Linux VPS の基本コマンド(セルフホスト向け)](/blogs/basic-linux-vps-commands-self-hosting)、Mac も使うなら [macOS ターミナル版](/blogs/macos-terminal-commands-for-developers)、最初のデプロイは [Coolify で Next.js を VPS にホストする方法](/blogs/host-nextjs-on-vps-with-coolify)をどうぞ。Mac から Windows マシンにつなぐ方法は、[Mac から Windows VM に SSH 接続する](/blogs/ssh-into-windows-vm-from-mac)を見てください。
