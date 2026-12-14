---
title: MacからWindows VMにSSHで接続する方法(Windows 11のOpenSSH Server)
seoTitle: MacからWindows VMにSSH接続する手順|OpenSSH Server
description: Windows 11 VM に OpenSSH Server を入れ、インストールのフリーズや管理者の鍵の落とし穴を解消。Mac から SSH で MCP サーバーの再起動とログ確認まで行います。
category: リモートアクセス
publishedAt: 2026-11-18T01:32:53+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 10
readTime: 9 min
primaryKeyword: mac windows ssh 接続
keywords: [mac から windows ssh 接続, openssh server windows 11, administrators_authorized_keys, windows vm ssh, scp windows mac, sshd サービス 見つからない]
related: [windows-mcp-server-for-mac-utm-vm, utm-mcp-server-windows-test-automation, ssh-into-linux-vm-from-mac, rdp-from-mac-to-linux]
subclipBlurb: Subclip は MCP サーバーをつなげる AI 動画エディタです。リモートデバッグの様子を録画して、短い解説動画にまとめたいときに便利です。
rankizzBlurb: Rankizz は、公開した記事の検索順位と AI 検索での引用状況を追跡できるツールです。Web アプリ、REST API、MCP サーバーから使えます。
---

この記事では、Mac のターミナルから Windows 11 VM に SSH で入り、鍵認証でログインするところまで進めます。VM のウィンドウを開かなくても、Windows の MCP サーバーを再起動したりログを読んだりできるようになります。必要なものは、Mac から届く Windows 11 VM(私の環境は UTM の VM で、デフォルトの共有ネットワークの `192.168.x.x` です)と、VM 内の管理者権限の PowerShell です。先に正直に書いておくと、私の VM では OpenSSH Server のインストールが固まってしまい、メモを見返しても完了したとは書いていません。そのため、インストールの章では公式ドキュメントの手順を載せ、そのあとに、まさにその固まる現象のトラブルシューティングをまとめました。コマンドは Microsoft の OpenSSH ドキュメントに沿っています。

![図:Mac では ed25519 の鍵と ~/.ssh/config の winvm エントリを用意し、ssh winvm でポート 22 に接続します。Windows 11 VM では OpenSSH-Server-In-TCP のファイアウォールルールを通って sshd サービスに届き、既定のシェルの PowerShell で windows-mcp-server タスクを再起動したり server.log を読んだりします。公開鍵は、管理者アカウントなら administrators_authorized_keys、それ以外はユーザーの authorized_keys に置きます。](https://cdn.prosamik.com/blogs/ssh-into-windows-vm-from-mac/ssh-windows-vm-openssh-keys-diagram-20261214.webp)

## 結論

1. Windows の管理者 PowerShell で `Add-WindowsCapability -Online -Name OpenSSH.Server~~~~0.0.1.0` を実行します。
2. `Start-Service sshd` を実行し、続けて `Set-Service -Name sshd -StartupType 'Automatic'` を実行します。
3. ファイアウォールのルール `OpenSSH-Server-In-TCP` があることを確認します(通常はセットアップ時に作られます)。
4. Mac で `ssh <windows-user>@<vm-ip>` を実行し、ホストキーを承認してパスワードを入力します。
5. 鍵認証に切り替えます。管理者アカウントの場合は、公開鍵を `C:\ProgramData\ssh\administrators_authorized_keys` に置き、`icacls` で権限を絞ります。
6. `~/.ssh/config` にエントリを追加して、`ssh winvm` で入れるようにします。

## 環境

| 項目 | 値 |
|---|---|
| ホスト | MacBook、macOS、標準の OpenSSH クライアント |
| ゲスト | UTM 上の Windows 11 ARM64、共有ネットワーク(`192.168.x.x` のアドレス) |
| Windows の OpenSSH | オンデマンド機能 `OpenSSH.Server~~~~0.0.1.0` |
| MCP サーバー | windows-mcp、タスクスケジューラのタスク `windows-mcp-server` |

## ステップ 1: インストール状況を確認する

まず、OpenSSH Server がすでに入っているかを確認します。管理者権限の PowerShell で実行します。

```powershell
Get-WindowsCapability -Online | Where-Object Name -like 'OpenSSH*'
```

私の VM では、クライアントは入っていて、サーバーは未導入でした。

```text
Name  : OpenSSH.Client~~~~0.0.1.0
State : Installed

Name  : OpenSSH.Server~~~~0.0.1.0
State : NotPresent
```

## ステップ 2: OpenSSH Server をインストールする

サーバーは Windows の機能としてインストールします。Microsoft のドキュメントにあるコマンドはこちらです。

```powershell
Add-WindowsCapability -Online -Name OpenSSH.Server~~~~0.0.1.0
```

ドキュメントに載っている想定の出力です。

```text
Path          :
Online        : True
RestartNeeded : False
```

私の VM では、このコマンドが長い間プログレスバーのまま止まりました。この機能は Windows Update 経由でダウンロードされるので、固まることがあります。GUI で行う場合は **設定、システム、オプション機能、機能を表示、OpenSSH Server、追加** の順に進みます(Microsoft のドキュメントでは、Windows 11 では「オプション機能」で検索するよう案内しています)。固まった場合は「トラブルシューティング」へ進んでください。ステップ 1 の確認で `Installed` と表示されるまで、先に進まないでください。

## ステップ 3: sshd を起動してファイアウォールを開ける

機能のインストールが終わる前にサービスを起動しようとすると失敗します。私は `Start-Service sshd` を早く実行しすぎて次のエラーが出ましたが、これは単にインストールが終わっていなかっただけです。

```text
Cannot find any service with service name 'sshd'
```

インストールできたら、Microsoft のドキュメントにあるコマンドを実行します。

```powershell
Start-Service sshd
Set-Service -Name sshd -StartupType 'Automatic'

if (!(Get-NetFirewallRule -Name "OpenSSH-Server-In-TCP" -ErrorAction SilentlyContinue)) {
    New-NetFirewallRule -Name 'OpenSSH-Server-In-TCP' -DisplayName 'OpenSSH Server (sshd)' -Enabled True -Direction Inbound -Protocol TCP -Action Allow -LocalPort 22
}
```

ドキュメントによると、サーバーをインストールすると 22 番ポート用のルールは自動で作られます。`if` ブロックは、ルールが見つからない場合の保険です。

## ステップ 4: Mac からパスワードで接続する

まずはパスワードでつないで、サービスが動いているか確かめます。Windows のアカウント名と VM の IP を使います(IP は Windows の `ipconfig` で分かります)。

```bash
ssh <windows-user>@<vm-ip>
```

ホストキーを信頼するか聞かれるので承認し、そのあとパスワードを入力します。ドキュメントによると、デフォルトのシェルは Windows のコマンドプロンプトなので、`<user>@<pc-name> C:\Users\<user>>` のような表示になります。Microsoft アカウントを使っている場合、ユーザー名がメールアドレスと違うことがあるので、Windows で `whoami` を確認してください。

## ステップ 5: PowerShell をデフォルトのシェルにする

`Get-Content` のようなコマンドをそのまま使いたいなら、SSH のデフォルトシェルを PowerShell にしておきます。ドキュメントでは、`HKLM:\SOFTWARE\OpenSSH` の下に文字列値 `DefaultShell` を設定します。管理者権限の PowerShell で実行します。

```powershell
New-ItemProperty -Path "HKLM:\SOFTWARE\OpenSSH" -Name DefaultShell -Value "C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe" -PropertyType String -Force
```

これが効くのはサーバー側だけで、新しいセッションから反映されます。

## ステップ 6: 鍵認証を設定する

鍵認証にすると、パスワードを打たずに済み、スクリプトからも接続できます。Mac で、まだ鍵がなければ作ります。

```bash
ssh-keygen -t ed25519
```

公開鍵を置く場所は、アカウントの種類で変わります。標準ユーザーなら `C:\Users\<user>\.ssh\authorized_keys` です。Administrators グループのメンバーは違います。Microsoft のドキュメントによると、管理者用のファイルは `C:\ProgramData\ssh\administrators_authorized_keys` で、ユーザーごとのファイルに置いた鍵は管理者では無視されます。鍵認証がいつの間にかパスワード入力に戻ってしまう原因は、たいていこれです。

Mac から鍵をコピーします。

```bash
scp ~/.ssh/id_ed25519.pub <windows-user>@<vm-ip>:C:/Users/<windows-user>/mykey.pub
```

次に、Windows の管理者 PowerShell で、鍵を追記して権限を直します。ドキュメントのコマンドを、ローカルのファイル向けに調整したものです。

```powershell
Add-Content -Force -Path "$env:ProgramData\ssh\administrators_authorized_keys" -Value (Get-Content "$env:USERPROFILE\mykey.pub")
icacls.exe "$env:ProgramData\ssh\administrators_authorized_keys" /inheritance:r /grant "Administrators:F" /grant "SYSTEM:F"
Remove-Item "$env:USERPROFILE\mykey.pub"
```

ドキュメントによると、このファイルには `SYSTEM` と `Administrators` のエントリだけを残し、`SYSTEM` にフルコントロールを与える必要があります。英語以外の Windows ではグループ名が違うので、Administrators には SID 形式の `*S-1-5-32-544` を使うよう、ドキュメントは勧めています。なお、私の VM ではインストールが終わらなかったため、この鍵の設定は実際には試していません。

## ステップ 7: SSH の config にエントリを追加する

config にエントリを書いておくと、毎回の入力が短くなります。Mac で `~/.ssh/config` を編集します。

```text
Host winvm
    HostName <vm-ip>
    User <windows-user>
    IdentityFile ~/.ssh/id_ed25519
```

これで `ssh winvm` が使えます。`scp file.txt winvm:C:/Users/<windows-user>/` も同じです。起動のたびに VM の IP が変わる場合は、ここの `HostName` を更新してください。

## ステップ 8: SSH で MCP サーバーを管理する

私が SSH を使いたかった理由はこれです。Mac から Windows の MCP サーバーを再起動し、ログを読みます。デフォルトシェルを PowerShell にしておけば、次のコマンドがそのまま動きます。タスク名とログのパスは、私の VM で `windows-mcp install` コマンドが作ったものです。

```bash
ssh winvm 'Get-ScheduledTask -TaskName "windows-mcp-server"'
ssh winvm 'Stop-ScheduledTask -TaskName "windows-mcp-server"; Start-ScheduledTask -TaskName "windows-mcp-server"'
ssh winvm 'Get-Content "$env:USERPROFILE\.windows-mcp\server.log" -Tail 50'
ssh winvm 'Get-Content "$env:USERPROFILE\.windows-mcp\server.error.log" -Tail 50'
```

そのあと Mac から確認します。`curl -v http://<vm-ip>:8000/mcp` が `400 Bad Request: Missing session ID` を返せば OK です。サーバー自体のセットアップは [Windows MCP サーバーのガイド](/blogs/windows-mcp-server-for-mac-utm-vm)にまとめています。ドキュメントからの注意点をひとつ。鍵認証で開いたセッションにはユーザーの資格情報がないので、そこから外部へ自分として認証することはできません。ここで使うコマンドなら問題ありません。タスクの動きは対話セッションと違う場合があるので、結果は `curl` で確かめてください。

## トラブルシューティング

| 症状 | 原因 | 対処 |
|---|---|---|
| `Add-WindowsCapability` がプログレスバーのまま止まる | オンデマンド機能は Windows Update 経由でダウンロードされるため、止まったり遅くなったりする | 数分待ちます。オプション機能の画面から入れてみてください。`Test-NetConnection windowsupdate.microsoft.com -Port 443` で接続を確認します。それでも失敗するなら、更新サービスをリセットするか、下のポータブル版を使います。 |
| `Cannot find any service with service name 'sshd'` | サーバー機能がまだインストールされていない | ステップ 1 の確認をもう一度実行します。`Installed` と出てからサービスを起動してください。 |
| Mac から `Connection refused` になる | `sshd` が動いていない | Windows で `Start-Service sshd` を実行します。 |
| `ssh` が固まってタイムアウトする | ファイアウォールのルールがない、または IP が違う | `OpenSSH-Server-In-TCP` ルールと、`ipconfig` で IP を確認します。 |
| 鍵を設定したのにパスワードを聞かれる(管理者アカウント) | 鍵がユーザー用のファイルにある、または `icacls` の権限が違う | `C:\ProgramData\ssh\administrators_authorized_keys` を使い、`icacls` のコマンドを実行します。 |
| `'Get-Content' is not recognized` と出る | デフォルトシェルが `cmd.exe` のまま | ステップ 5 のとおり `DefaultShell` を設定します。 |

最後の 4 行は Microsoft のドキュメントと一般的な経験によるもので、私自身のセッションで出たエラーではありません。

オンデマンド機能がどうしてもインストールできない場合は、別の道があります。Microsoft はポータブル版の OpenSSH、[Win32-OpenSSH](https://github.com/PowerShell/Win32-OpenSSH/releases) を公開しています。リリースページには `OpenSSH-ARM64.zip` と `OpenSSH-Win64.zip`、それに MSI インストーラーが並んでいます。私はまだ入れていません。使う前に、サービスの登録方法をプロジェクトの wiki で確認してください。

## セキュリティ

SSH では VM のシェルを丸ごと操作できるので、MCP サーバーより強い権限を渡すことになります。22 番ポートは UTM の共有ネットワークの中にとどめて、ルーターでポート転送しないでください。鍵認証を使い、鍵でつながるようになったら、`C:\ProgramData\ssh\sshd_config` でパスワード認証を切ることも検討してください(編集後は `sshd` を再起動します)。普段使いのアカウントではなく、使い捨ての Windows ユーザーを使いましょう。変更する前にはスナップショットを取っておきます。無効にするには、`Stop-Service sshd` と `Set-Service -Name sshd -StartupType 'Disabled'` を実行し、`Disable-NetFirewallRule -Name 'OpenSSH-Server-In-TCP'` でファイアウォールのルールも無効にします。もうひとつ、別の記事で扱った MCP サーバーは 8000 番という別のポートで動いていて、`--allow-insecure-remote` を付けて起動した場合は認証がまったくありません。

## エージェントで試す

Mac でシェルコマンドを実行できるエージェントなら、SSH の config のエントリを渡して任せられます。次のプロンプトを貼り付けてください。

```text
Using only the shell and the SSH host alias "winvm":
1. Run: ssh winvm 'Get-ScheduledTask -TaskName "windows-mcp-server"' and report its State.
2. Run: ssh winvm 'Get-Content "$env:USERPROFILE\.windows-mcp\server.error.log" -Tail 20' and summarise any errors.
3. If the task is not Running, run Start-ScheduledTask for it over SSH, wait 10 seconds,
   then run: curl -s -o /dev/null -w "%{http_code}" http://<vm-ip>:8000/mcp
   and report whether the code is 400.
Do not change any other setting on the VM.
```

## よくある質問

### Windows 11 で SSH を有効にするには?

OpenSSH Server のオプション機能をインストールし、`sshd` サービスを起動して、自動起動に設定します。PowerShell なら、`Add-WindowsCapability -Online -Name OpenSSH.Server~~~~0.0.1.0` のあとに `Start-Service sshd` を実行します。

### Windows で鍵認証なのにパスワードを聞かれるのはなぜ?

アカウントが管理者の場合、Windows はユーザーフォルダのファイルではなく `C:\ProgramData\ssh\administrators_authorized_keys` を読みます。このファイルは、権限を `Administrators` と `SYSTEM` だけに絞る必要があり、設定には `icacls` を使います。

### sshd サービスが見つからないのはなぜ?

OpenSSH Server の機能がインストールされていないからです。`Get-WindowsCapability -Online | Where-Object Name -like 'OpenSSH*'` で確認してください。サーバーが `Installed` になっている必要があります。

### Mac から Windows に scp でファイルをコピーできますか?

できます。SSH がつながれば、`scp file.txt winvm:C:/Users/<user>/` で 1 つのファイルをコピーできます。Windows 側のパスはスラッシュで書きます。

### Windows の SSH をインターネットに公開してもいいですか?

やめてください。ホスト専用か、共有の VM ネットワークの中にとどめます。使い捨てのテスト VM であっても、22 番ポートを転送してはいけません。

## 次のステップ

SSH が使えれば、Mac から MCP サーバーの再起動やデバッグができます。サーバーのセットアップは [MacでWindows MCPサーバーを立てる方法](/blogs/windows-mcp-server-for-mac-utm-vm)、テストの流れは [UTMテスト自動化のガイド](/blogs/utm-mcp-server-windows-test-automation)にあります。Linux のゲストなら、[LinuxのVMにSSHで接続する方法](/blogs/ssh-into-linux-vm-from-mac)と [MacからLinuxにRDPで接続する方法](/blogs/rdp-from-mac-to-linux)もどうぞ。
