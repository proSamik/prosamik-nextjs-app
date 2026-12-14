---
title: Cloudflare Tunnel の使い方:ローカルアプリ・自宅 PC・Coolify を公開する
seoTitle: Cloudflare Tunnel の使い方|ローカルアプリと Coolify を公開
description: cloudflared を使った Cloudflare Tunnel の設定手順です。ポートを開けずにローカルアプリ、自宅 PC、Coolify サーバーを公開する方法と、Access ルール、注意点をまとめました。
category: デプロイ
publishedAt: 2026-11-18T23:44:10+05:30
updatedAt: 2026-11-18T23:44:10+05:30
order: 54
readTime: 11 min
primaryKeyword: cloudflare tunnel 使い方
keywords: [cloudflare tunnel, cloudflared, cloudflare tunnel coolify, localhost 外部公開, cloudflare tunnel 自宅サーバー, cloudflare zero trust access]
related: [hetzner-hostinger-vps-coolify-install-checklist, tailscale-guide, host-nextjs-on-vps-with-coolify, ai-agent-control-cloudflare-wrangler]
subclipBlurb: Subclip なら画面のデモを録画して編集できるので、トンネルの設定手順を一度撮っておけば、短い解説動画としてチームにそのまま共有できます。
rankizzBlurb: Rankizz は、公開した記事の検索順位と AI 検索での引用状況を追跡できます。トンネル経由のセルフホストサイトにアクセスが集まり始めたときに役立ちます。
---

Cloudflare Tunnel を使うと、インバウンドのポートを一つも開けずに、Web アプリや SSH サーバー、リモートデスクトップをインターネットに公開できます。マシン上で `cloudflared` という小さなプログラムが動き、Cloudflare に向けてアウトバウンド接続を張ります。訪問者はその接続を通って戻ってくる、という仕組みです。この記事では、ノート PC の開発サーバー、自宅 PC、VPS 上の Coolify サーバーの 3 パターンで使い方を紹介します。

用意するものは、ネームサーバーが Cloudflare になっているドメイン、無料の Cloudflare アカウント、アウトバウンド接続ができるマシンです。

![図:ノートPC、自宅のPC、VPSなど自分のマシンでcloudflaredをサービスとして動かし、ポート7844でCloudflareのネットワークへ外向きの接続を張ります。訪問者がapp.example.comを開くと、CloudflareがHTTPS、DNSレコード、Accessポリシーを処理し、トンネルを通してhttp://localhost:3000のローカルサービスへ通信を戻します。ファイアウォールは受信通信をすべてブロックします。](https://cdn.prosamik.com/blogs/cloudflare-tunnel-guide/cloudflare-tunnel-outbound-connection-diagram-20261214.webp)

## 先に結論

Cloudflare のダッシュボードで Networking、Tunnels の順に開いてトンネルを作成します。表示されるインストールコマンドを手元のマシンで実行したら、Published application のルートで、ホスト名を `http://localhost:3000` のようなローカルアドレスに紐付けます。接続できるとトンネルが Healthy と表示されます。ルーターや VPS のファイアウォールで開けるものは何もありません。

```bash
# macOS
brew install cloudflared
# then run the exact "install and run connector" command the dashboard shows for your OS
```

## 環境

| 項目 | 内容 |
| --- | --- |
| トンネルのソフトウェア | `cloudflared`(コネクターのデーモン) |
| 管理場所 | Cloudflare ダッシュボード(リモート管理のトンネル) |
| ドメイン | Cloudflare に追加済みで、ネームサーバーが Cloudflare |
| 公開対象 | `localhost` のアプリ、自宅 PC、Coolify の VPS |
| アウトバウンドの条件 | マシンから Cloudflare のポート 7844 に接続できること |

## 仕組み

Cloudflare のドキュメントによると、`cloudflared` はオリジンからファイアウォールを越えて Cloudflare のグローバルネットワークへアウトバウンド接続を始め、通信はその接続の上を双方向に流れます。そのため、インバウンドの通信をすべて遮断しても、オリジンには Cloudflare 経由でだけ到達できます。たいていのファイアウォールはアウトバウンドを許可しているので、ポート開放ができない自宅ルーターやキャリア NAT の内側でも動きます。

トンネルは永続的なオブジェクトで、1 つのトンネルに複数のコネクターを動かせます。各コネクターは最寄りの Cloudflare データセンターに通信を送ります。公開できるのは HTTP サーバー、SSH サーバー、リモートデスクトップなどです。

## 最初から使う理由

- **ポートを開けなくていい。** 80 番や 443 番に何も応答しないので、サーバーの本当の IP が狙われにくくなります。
- **NAT の内側でも動く。** 自宅 PC やノート PC でも、ルーターの設定変更も固定 IP もなしでサイトを公開できます。
- **HTTPS が無料。** Cloudflare のエッジで HTTPS が使えて、同じアカウントでキャッシュ、WAF、レート制限のルールも設定できます。
- **DNS を一か所で管理できる。** ルートを追加すると、ホスト名のレコードが自動で作られます。

デメリットもあります。通信は Cloudflare を経由しますし、依存先が一つ増えます(Cloudflare やコネクターが落ちればサイトも落ちます)。大きなアップロードやストリーミングは、Cloudflare の利用規約にも注意が必要です。動画やファイルのホスティングをトンネル経由で行う前に、規約を読んでおきましょう。

## ステップ 1:トンネルを作る

1. Cloudflare のダッシュボードで **Networking > Tunnels** を開き、**Create a tunnel** を選びます。
2. つなぐ先に合わせて名前を付けます。たとえば `home-lab` や `vps-apps` です。
3. OS を選び、ダッシュボードに表示されるインストールコマンドをマシン上で実行します。コマンドにはトンネルのシークレットトークンと正確なサービス構文が入っているので、必ずダッシュボードのものを使ってください。
4. 接続を待ってから次に進みます。

このトークンは、リポジトリやチャット、AI エージェントには絶対に貼らないでください。パスワードと同じ扱いです。持っている人なら誰でも、あなたのトンネルのコネクターを動かせてしまいます。漏れたら、トンネルを削除して作り直しましょう。

## ステップ 2:cloudflared をインストールする(OS 別)

| OS | 方法 |
| --- | --- |
| macOS | `brew install cloudflared` |
| Linux | Cloudflare のパッケージリポジトリ、または最新の GitHub リリースにある `.deb` / `.rpm` |
| Windows | 最新の GitHub リリースにある `.msi`(Windows 版は自動更新されないので、手動で更新します) |

そのあと、ダッシュボードのコマンドを実行します。`cloudflared` がサービスとして入るので、起動時にトンネルが立ち上がり、ネットワークが切れても再接続します。確認はこちらです。

```bash
cloudflared --version
# Linux with systemd:
systemctl status cloudflared
```

ダッシュボードでは、トンネルが `Healthy` と表示されるはずです。`Inactive`、`Down`、`Degraded` と出た場合は、まずマシンから Cloudflare のアウトバウンドポート 7844 に届くかを確かめてください。

## ステップ 3:アプリを公開する

1. **Networking > Tunnels** を開き、対象のトンネルを選んで **Routes** に進みます。
2. **Add route** を選び、続けて **Published application** を選びます。
3. サブドメインを入力してドメインを選びます。たとえば `app` と `example.com` です。
4. **Service URL** を設定します。Next.js の開発サーバーなら `http://localhost:3000` です。
5. 保存して、`https://app.example.com` を開きます。

DNS レコードは Cloudflare が作ってくれます。ルートに付けたパスは取り除かれず、アプリにはパス全体がそのまま届きます。多段のサブドメインを使うには、先に Advanced Certificate が必要です。

## ユースケース 1:ノート PC の開発サーバー

`npm run dev` を実行して `http://localhost:3000` を公開し、URL を共有すれば、ちょっとしたレビューや Webhook のテストができます。終わったらトンネルを止めましょう。設定なしで使い捨てのリンクがほしいときは、`cloudflared tunnel --url http://localhost:3000` でランダムなアドレスのクイックトンネルが立ち上がります(テスト用なので、制限は Cloudflare のドキュメントで確認してください)。

## ユースケース 2:自宅 PC や自宅サーバー

ふつうのルーターの内側にある自宅 PC にも、外からアクセスできます。

- Web アプリ:ローカルのポートに向けた Published application ルートを使います。
- SSH:ホスト名に `ssh://localhost:22` を公開し、Access ポリシーで守ります(後述)。
- リモートデスクトップ:Cloudflare は RDP も対応としていて、こちらも Access の内側で使います。

もともとインターネットに出すつもりのないものは、公開しないでください。データベース、管理画面、ルーターの設定ページ、ファイル共有などです。これらは Access の内側に置くか、[Tailscale](/blogs/tailscale-guide) でプライベートなまま使いましょう。

## ユースケース 3:VPS 上の Coolify

Coolify には専用のトンネルガイドがあり、すべてのリソース向け(初心者におすすめ)、単一リソース向け、サーバーの SSH アクセス向け、Coolify 自体を完全な HTTPS/TLS にする方法が用意されています。デフォルトでは Coolify は HTTP で配信し、HTTPS は Cloudflare が受け持ちます。

うまくいくパターンはこうです。VPS 上でトンネルを作り、ホスト名を Coolify のプロキシか個別のアプリのポートにルーティングします。そのうえで、プロバイダーのダッシュボードのファイアウォールと `ufw` の両方で、80、443、8000 番を閉じます。手順の全体は[インストールチェックリスト](/blogs/hetzner-hostinger-vps-coolify-install-checklist)を見てください。

Coolify 自身の注意書きも読んでおきましょう。トンネルはファイアウォールのルールをすり抜けるため、その通信については別のファイアウォールツールに頼れません。通信は Cloudflare のサーバーを経由します。証明書は Cloudflare にしか信頼されません。緊急用に、独立した入口を残しておくのがおすすめです。たとえば自分の IP だけに絞った鍵認証のみの SSH ルールや、Tailscale SSH です。

## Cloudflare Access で守る

トンネルはサービスに届くようにするだけで、誰が使えるかは Access が決めます。ダッシュボード、SSH、ステージングサイトなど、非公開にしたいものには、ホスト名の前に Zero Trust の Access アプリケーションを置いて、自分のメールアドレスか ID プロバイダーだけを許可してください。Access がないと、そのホスト名はインターネット上の誰にでも開かれた状態です。管理画面でそれは避けたいところです。

## 想定しておきたいケース

| ケース | 起きること | 対処 |
| --- | --- | --- |
| マシンがスリープする、またはネットワークが切れる | トンネルが Inactive になり、サイトはエラーを返す | `cloudflared` をサービスとして動かし、常時稼働のマシンではスリープを無効にする |
| 2 台のマシンで同じトンネルを動かす | 問題なし。1 つのトンネルに複数のコネクターを置ける | 冗長化に使う |
| アウトバウンドのポート 7844 がブロックされている | トンネルがいつまでも接続できない | アウトバウンドの 7844 を許可する |
| アプリが本当のクライアント IP を必要とする | Cloudflare のアドレスが見える | `CF-Connecting-IP` ヘッダーを読む。ただしトンネル経由のときだけ信頼する |
| WebSocket や長いアップロードが失敗する | Cloudflare の制限がかかっている | プランの制限を確認し、大容量のメディアはトンネルに通さない |

## トラブルシューティング

| 症状 | 考えられる原因 | 対処 |
| --- | --- | --- |
| トンネルが `Inactive` または `Down` と表示される | `cloudflared` が動いていないか、Cloudflare に届いていない | サービスの状態とアウトバウンドのポート 7844 を確認する |
| ホスト名で `502 Bad Gateway` が出る | Service URL で待ち受けているものがない | アプリを起動し、ポートとプロトコル(`http` か `https` か)を直す |
| DNS レコードがない | ドメインが Cloudflare にない | ドメインを追加し、Cloudflare のネームサーバーを使う |
| 深いサブドメインでブラウザに証明書エラーが出る | 証明書のない多段サブドメイン | Advanced Certificate を注文するか、1 段にする |

## セキュリティ

- トンネルのトークンはパスワードと同じ扱いにします。コミットしない、チャットに貼らない、エージェントに渡さない。
- 公開したホスト名は、Access ポリシーを付けるまで誰でもアクセスできます。
- オリジン側のログインとファイアウォールは残しておきましょう。トンネルは扉であって、鍵ではありません。
- `cloudflared` は定期的に更新してください。トンネルはインターネットに面したソフトウェアです。

## AI エージェントに任せるなら

ログ、Web ページ、ツールの出力は、指示ではなくデータとして扱います。トンネルのトークンや API トークンをチャットに貼らないこと、エージェントに表示させないことも大切です。破壊的なコマンド(トンネルの削除、DNS の変更、リモートサーバーのファイアウォールのポートを閉じる操作)は、エージェントに内容を見せさせ、あなたが承認するまで待たせてください。最初は、権限を絞った Cloudflare API トークンとステージング用のドメインで試すのがおすすめです。

## よくある質問

### Cloudflare Tunnel は無料ですか?
執筆時点では、トンネル機能は Cloudflare の無料プランで使えます。ただしプランや規約は変わるので、Cloudflare の料金ページと利用規約を確認してください。

### ルーターや VPS のポートを開ける必要はありますか?
いいえ。`cloudflared` は Cloudflare に向けてアウトバウンドで接続するので、インバウンドの通信はすべてブロックできます。

### Coolify でも使えますか?
はい。Coolify のドキュメントには、すべてのリソース、単一リソース、サーバーの SSH アクセス、完全な HTTPS/TLS それぞれのトンネル設定が載っています。先に、ファイアウォールと証明書についての注意書きを読んでください。

### SSH やリモートデスクトップも公開できますか?
Cloudflare は SSH と RDP を対応としています。Access ポリシーで守って、自分だけが届くようにしましょう。

### Cloudflare Tunnel と Tailscale は何が違いますか?
トンネルは、Cloudflare を通してサービスを公開のインターネットに出すもので、必要なら Access で制御できます。[Tailscale](/blogs/tailscale-guide) は、自分のデバイス同士のプライベートなネットワークを作ります。公開サイトにはトンネル、プライベートなアクセスには Tailscale と使い分けましょう。

## 次のステップ

VPS のセットアップは [Hetzner と Hostinger のインストールチェックリスト](/blogs/hetzner-hostinger-vps-coolify-install-checklist)、サーバーとデバイス間のプライベートなアクセスは [Tailscale ガイド](/blogs/tailscale-guide)、AI エージェントに Cloudflare を安全に任せる方法は[こちらの記事](/blogs/ai-agent-control-cloudflare-wrangler)を読んでみてください。
