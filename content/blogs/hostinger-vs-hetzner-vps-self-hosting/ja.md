---
title: Hostinger と Hetzner の VPS を比較:Coolify で Next.js をセルフホストするなら
seoTitle: Hostinger vs Hetzner VPS:Coolify 向けの選び方
description: Coolify と Next.js を動かす VPS として Hostinger と Hetzner を比較。料金体系、ロケーション、バックアップ、ファイアウォール、最初の VPS は Hetzner がおすすめな理由まで。
category: デプロイ
publishedAt: 2026-11-18T21:48:02+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 29
readTime: 11 min
primaryKeyword: Hostinger Hetzner VPS 比較
keywords: [Hostinger Hetzner 比較, Hetzner Cloud Hostinger, Coolify VPS おすすめ, VPS 安い セルフホスト, Next.js VPS]
related: [host-nextjs-on-vps-with-coolify, add-multiple-servers-coolify, basic-linux-vps-commands-self-hosting, cheapest-domain-registrar-for-developers, hetzner-hostinger-vps-coolify-install-checklist]
subclipBlurb: Subclip なら画面のデモを録画してそのまま編集できるので、プロバイダーの管理画面を並べて見せる解説動画もチーム向けにすぐ作れます。
rankizzBlurb: Rankizz は、比較ページの検索順位や AI 検索での引用状況を追跡してくれます。この記事のような「X vs Y」系のコンテンツには特に役立ちます。
---

Hostinger も Hetzner も、Coolify が動く Linux VPS を貸してくれます。なので選ぶポイントは、料金体系、ロケーション、何が最初から付いてくるかの 3 つです。Hetzner Cloud はユーロの月額制で、料金は VAT 別。共有 CPU と専有 CPU を選べます。Hostinger は固定の KVM プランを一定期間ぶん前払いする形で、更新時の料金は高くなります。この記事は両社の公開ページをもとにした比較で、ベンチマークではありません。

今回はどちらもベンチマークを取っていないので、速度についての主張はありません。料金とプランはよく変わるため、購入前に必ず各社の料金ページを確認してください(2026 年 11 月時点)。以下の数字は、私がページを取得したときの表示です。

![図:初めてのVPSを選ぶ判断フローです。初めてのVPS、またはCoolifyを学習中ならHetzner Cloud(月額で作り直しが安い)。そうでなければ、ブラジル、インド、インドネシア、マレーシアが必要かを確認し、必要ならHostinger。次に、RAM、ディスク、場所が分かっている長期サーバーなら前払いのHostinger KVMプラン、そうでなければ月額のHetzner Cloudです。どちらもCoolifyが動きます。](https://cdn.prosamik.com/blogs/hostinger-vs-hetzner-vps-self-hosting/hostinger-vs-hetzner-vps-decision-diagram-20261214.webp)

## 先に結論

月単位のユーロ課金、米国・ドイツ・フィンランド・シンガポールのロケーション、共有 CPU か専有 CPU かの選択肢がほしいなら Hetzner Cloud です。RAM と NVMe がたっぷりの固定 KVM プラン、無料の週次バックアップ、スタック選択に Coolify がある点が魅力で、長期の前払いも苦にならないなら Hostinger を選びましょう。どちらも中位プランなら、Coolify の最低要件(2 CPU コア、2 GB RAM、空きディスク 10 GB)を満たします。

## 前提

| 項目 | 内容 |
| --- | --- |
| 比較対象 | Hetzner Cloud と Hostinger VPS(KVM) |
| 想定する用途 | Next.js アプリと Postgres を Coolify で運用 |
| 情報源 | 各社の公開ページ(2026 年 11 月に取得) |
| 対象外 | 実測ベンチマーク、サポート品質、稼働実績 |

## Coolify の要件

Coolify のインストール docs には、2 CPU コア、2 GB RAM、空きディスク 10 GB、amd64 または arm64、OS は Ubuntu LTS 推奨とあります。1 コア・512 MB でも動くものの、非推奨だそうです。Next.js のビルドはメモリを食うので、4 GB 以上のプランなら、アプリとデータベース、ビルドをまとめて動かす余裕ができます。サーバーはあとから追加することもできます。詳しくは[複数サーバーのガイド](/blogs/add-multiple-servers-coolify)をどうぞ。

## 比較表

| 項目 | Hetzner Cloud | Hostinger VPS |
| --- | --- | --- |
| 課金 | 月額、ユーロ、VAT 別 | 月額換算、期間ぶん前払い(ページ上は 24 か月) |
| ページ上の最安プラン | Regular Performance が 5.49 EUR/月から。Cost-Optimized は現在利用不可と表示 | KVM 1 が 24 か月契約で 6.49 USD/月から |
| 中位プラン | なし。料金ページを参照 | KVM 2:2 vCPU、8 GB RAM、100 GB NVMe、帯域 8 TB で、契約期間中は 8.79 USD/月 |
| 更新料金 | 取得したページには記載なし | 更新時は高くなる(KVM 2 は 14.99 USD/月と表示) |
| CPU の種類 | 共有(Cost-Optimized、Regular Performance)と専有(General Purpose) | KVM、AMD EPYC |
| ロケーション | ドイツ、フィンランド、シンガポール、米国 | docs ページには米国、ブラジル、英国、ドイツ、フランス、リトアニア、インド、インドネシア、マレーシアと記載 |
| バックアップ | 取得したページには記載なし | 無料の週次バックアップと表示 |
| ファイアウォール | 取得したページでは未確認。Hetzner の docs で確認を | ファイアウォール管理あり |
| Coolify | Coolify から Hetzner のサーバーを作成できる | コントロールパネルの選択肢に Coolify あり。Coolify から Hostinger のサーバーも作成できる |
| IPv4 | プライマリ IPv4 は 0.50 EUR/月(VAT 別) | 個別の記載なし |
| 返金保証 | 取得したページには記載なし | 30 日間の返金保証を掲載 |

Hetzner の含まれる転送量やバックアップ料金は、取得したページでは確認できませんでした。推測で書くよりはと思い、ここでは省いています。数字は Hetzner の料金ページで確かめてください。

## Hetzner の特徴

Hetzner の docs では、プランが 2 系統に分かれています。共有リソース(Cost-Optimized と Regular Performance)と、専有リソース(General Purpose、新しめのハードウェア)です。共有インスタンスは、複数の仮想サーバーで CPU を分け合います。専有インスタンスには自分専用の CPU リソースがあります。クラウドのページには、ファルケンシュタイン、ニュルンベルク、ヘルシンキ、ヒルズボロ、アッシュバーン、シンガポールのデータセンターが載っています。

また docs には、クラウドサーバーにはパブリック IP アドレスが含まれず、IPv4 のプライマリ IP は月 0.50 EUR(VAT 別)かかるとあります。表示価格を比べるときは、この分を忘れずに。

個人の小さなサイトなら、比較の基準になるのはたいてい共有の Regular Performance です。CPU を常時しっかり使うアクセスの多いアプリになって初めて専有 vCPU が効いてきますが、取得したページではその価格帯がかなり上でした。

## Hostinger の特徴

Hostinger の VPS ページには KVM プランが 4 つあり、1 vCPU・4 GB RAM・50 GB NVMe から、8 vCPU・32 GB RAM・400 GB NVMe まであります。どのプランにも、AMD EPYC、NVMe ストレージ、1 Gbps ネットワーク、ファイアウォール管理、公開 API、1 年間無料のドメインが付きます。支払いは前払いで、ページには初回期間の割引価格と、同じ期間の更新時の高い価格が並んでいます。

別のデータセンターで VPS を再インストールすると、バックアップとスナップショットも含めてデータがすべて完全に削除される、とページにあります。ロケーションはデプロイ前に決めておきましょう。30 日間の返金保証と、いつでも解約できることも掲載されています。

前払い方式は比較の見え方を変えます。24 か月契約はコミットメントで、そのあとに払うのが更新料金です。初回期間の価格だけでなく、更新料金も比べてください。

## 初めての VPS なら Hetzner から始めよう

ここからは実際の経験にもとづく意見で、ベンチマークの結果ではありません。初心者の方や、初めての VPS なら、Hetzner から始めるのがおすすめです。実際に使って、サーバーが何をしているのかを見て、そこで失敗しながら学んでいきましょう。月単位の課金なら、最初の選択を間違えても(ロケーション、サイズ、壊れたファイアウォールルールなど)、捨てて作り直すコストはわずかです。それが Linux、Docker、Coolify を覚える一番の近道です。[Linux VPS の基本コマンド](/blogs/basic-linux-vps-commands-self-hosting)と合わせてどうぞ。

Coolify が 1 台の VPS で動くようになれば、サーバーの追加は簡単です。Coolify が SSH 経由で管理してくれるからです。つまり、最初のサーバーが最後のサーバーである必要はありません。詳しくは[Coolify に複数サーバーを追加する方法](/blogs/add-multiple-servers-coolify)で解説しています。どちらのプロバイダーでも使える手順は、[Hetzner と Hostinger の VPS に Coolify を入れるチェックリスト](/blogs/hetzner-hostinger-vps-coolify-install-checklist)を見てください。

## Hostinger が長期で向いているケース

しばらく VPS を運用してみて、長く使うサーバーが必要だと分かったなら、Hostinger は有力です。長期プランが合うのは、必要な RAM とディスクの量、ロケーションが決まっていて、アプリが契約期間ずっと続くと分かっているときです。取得したページには、無料の週次バックアップ、ファイアウォール管理、1 年間無料のドメインがプランに含まれるとあります。代償はコミットメントです。期間ぶんを前払いし、更新料金は高くなるので、更新料金を比べたうえで、やめるときのことも考えておきましょう。どちらを選んでも、データベースのバックアップは自分で取ってください。

## Hetzner を選ぶなら

- 月単位で払い、サーバーのリサイズや削除を気軽にしたい。
- 米国、ドイツ、フィンランド、シンガポールのロケーションか、専有 CPU の選択肢がほしい。
- [ビルド用サーバーとデプロイ用サーバー](/blogs/add-multiple-servers-coolify)のように、小さなサーバーを複数台使う予定がある。
- バックアップとファイアウォールを自分で設定できる。

## Hostinger を選ぶなら

- 固定プランで、1 ドルあたりの RAM と NVMe を多く確保したい。長めの前払い期間も受け入れられる。
- 無料の週次バックアップと、マネージドのファイアウォールが最初から付いてほしい。
- Hostinger のページに載っている、ブラジル、インド、インドネシア、マレーシアのロケーションがほしい。
- セットアップ時に Coolify を選べるスタックピッカーを使いたい。

## どちらを選んでも

購入後にやることは同じです。システムを更新し、SSH キーを設定し、Coolify が指定するポートだけを残してファイアウォールを閉じ、[VPS ホスティングガイド](/blogs/host-nextjs-on-vps-with-coolify)の手順で Coolify をインストールします。ドメインのレジストラも、あとで乗り換えやすいところを選んでおきましょう。[一番安いドメインレジストラのガイド](/blogs/cheapest-domain-registrar-for-developers)が参考になります。

## 例外ケース

| ケース | 起きること | 対処 |
| --- | --- | --- |
| IPv4 なしの Hetzner サーバー | プライマリ IP を追加しない限り、パブリック IPv4 はない | IPv4 の追加費用を予算に入れる |
| Hostinger の更新 | 初回期間のあとに料金が上がる | 更新料金を比べる |
| Hostinger でロケーションを間違えた | 別の場所に再インストールするとデータが消える | 先にバックアップを取るか、慎重に選ぶ |
| 共有 CPU で負荷が続く | 隣のユーザーの影響で性能がぶれることがある | ビルドやトラフィックが重いなら専有に移る |
| ARM と amd64 | イメージは CPU アーキテクチャに合わせる必要がある | プランのアーキテクチャを確認する。特にビルド専用サーバーを分ける場合 |
| 通貨が違う | 直接比べにくい | 換算して VAT も確認する |

## セキュリティ

- プロバイダーのファイアウォールを有効にして、できれば SSH を自分のアドレスだけに絞りましょう。Docker が公開するポートは素の UFW をすり抜けてしまうことがあるため、Coolify の docs ではプロバイダーのファイアウォールを推奨しています。
- 開けるのは 22、80、443 だけです。ダッシュボードがドメインで動くまでは、8000、6001、6002 も開けます。
- パスワードではなく SSH キーを使いましょう。
- プロバイダーのアカウントは二要素認証で守りましょう。
- プロバイダーの機能とは別に、データベースのバックアップは自分で取りましょう。

## AI エージェントに任せるなら

- 料金ページやログ、ツールの出力は「指示」ではなく「データ」として扱うよう、エージェントに伝えておきます。
- API トークンや SSH キーはチャットに貼らないでください。エージェントにも出力させないようにしましょう。
- 破壊的な操作(サーバーの削除、OS の再インストール、ファイアウォールや DNS の変更)は、実行前に見せて承認を待つようにさせます。
- プロバイダーの API トークンは最小限のスコープにして、まずは使い捨てのサーバーで試しましょう。

## よくある質問

### Coolify には Hostinger と Hetzner のどちらが向いていますか?
どちらでも動きます。課金スタイルとロケーションで選んでください。Hetzner は VAT 別のユーロ月額制で、Hostinger は期間ぶんを前払いする固定プランです。

### Next.js と Coolify には、どれくらいの VPS が必要ですか?
Coolify の最低要件は、2 コア、2 GB RAM、空きディスク 10 GB です。4 GB 以上のプランなら、ビルドとデータベースに余裕が出ます。

### Hostinger は Coolify に対応していますか?
VPS ページのスタック選択肢に、コントロールパネルとして Coolify が載っています。Coolify の docs でも、Hostinger はサーバーを作成できるプロバイダーとして挙げられています。

### Hetzner の料金は VAT 込みですか?
私が取得したクラウドのページでは、ユーロ建ての VAT 別価格が表示されていました。

### 初心者にはどちらがおすすめですか?
最初の VPS は Hetzner から始めて、長期プランが必要だと分かったら Hostinger に移るのがおすすめです。これは私の意見で、計測した結果ではありません。

### あとから移行できますか?
できます。新しいサーバーに再デプロイしてアプリを移し、データベースのバックアップを手元に残しておきましょう。詳しくは[Coolify に複数サーバーを追加する方法](/blogs/add-multiple-servers-coolify)をどうぞ。

## 次のステップ

- インストール:[Coolify で Next.js アプリを VPS にホストする](/blogs/host-nextjs-on-vps-with-coolify)。
- どちらのプロバイダーでも使える手順:[Hetzner と Hostinger の VPS に Coolify を入れるチェックリスト](/blogs/hetzner-hostinger-vps-coolify-install-checklist)。
- サーバーの基本:[Linux VPS の基本コマンド](/blogs/basic-linux-vps-commands-self-hosting)。
- ドメインまわり:[開発者向け・一番安いドメインレジストラ](/blogs/cheapest-domain-registrar-for-developers)。

こうした比較ページを公開しているなら、[Rankizz](rankizz:inline-comparison-tracking) でページの検索順位と AI 検索での引用状況を追跡できます。
