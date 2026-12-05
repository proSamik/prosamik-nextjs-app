---
title: "Mac で Colima Docker を使って Next.js の Docker イメージをビルドする方法（Docker Desktop なし）"
seoTitle: "Mac の Colima Docker で Next.js イメージをビルドする方法"
description: Next.js のビルドを Coolify の VPS から Linux 機へ、さらに Docker Desktop と Colima を入れた Mac へ移した記録です。失敗談とビルド時間をすべて載せています。
category: デプロイ
publishedAt: 2026-12-05T04:30:00+05:30
updatedAt: 2026-12-05T04:30:00+05:30
order: 150
readTime: 15 min
primaryKeyword: colima docker
keywords: [colima docker, docker desktop 代替, colima docker desktop 違い, ghcr, github container registry, nextjs docker, docker build platform linux/amd64, docker rosetta, lima vm, orbstack docker desktop 比較]
related: [nextjs-memory-limits-vps-coolify, nextjs-heap-out-of-memory-coolify-watchdog, coolify-healthcheck-nextjs-docker-railpack, debug-failed-coolify-deploy-builds-locally]
subclipBlurb: Subclip はデスクトップ向けの動画エディタです。公式サイトは Next.js で作っていて、これまでビルドで重くなっていた同じ VPS 上の Coolify で動いています。
rankizzBlurb: Rankizz は、ページが Google で上位に出ているか、AI 検索で引用されているかを追跡します。デプロイでサイトが落ちれば、数字にそのまま表れます。
---

Next.js の Docker イメージは、いまは Mac 上で **Colima Docker** を使ってビルドしています。Colima は無料のコマンドライン版 Docker Desktop 代替ツールです。ビルドしたイメージは GitHub Container Registry（GHCR）に push し、Coolify には pull して動かすだけにしました。VPS で `next build` を走らせることは、もうありません。ここに至るまでは3段階でした。自宅の古い Linux ノート、Mac の Docker Desktop、そして Colima です。この記事では、その全記録を数字、トレードオフ、途中でやらかした失敗ごとまとめます。

なぜここまでやるのか。Coolify は、アプリを動かしているのと同じサーバーでビルドもするからです。私のサーバーは 2 vCPU、メモリ 8 GB で、複数のアプリが載っています。そこで Next.js をビルドすると、メモリを約 3.3 GB、CPU のほとんどを20分以上使い続けます。その間、同じサーバーの別のアプリがメモリ不足になり、503 を返しました。解決策は言えば単純で、別の場所でビルドして、完成したイメージだけをサーバーに渡すことです。

![ビフォーアフターの図。以前は git push で Coolify が本番 VPS 上で next build を実行し、約 3.3 GB のメモリを20分以上使います。同じ VPS 上の別アプリが飢餓状態になり、ヘルスチェックが 503 で失敗します。以後は Mac で npm run deploy を実行し、Colima を使った Mac か自宅の Linux 機で linux/amd64 イメージをビルドします。コミットタグと latest を付けてプライベートな GHCR に push し、Coolify API を呼びます。VPS はイメージを pull し、新しいコンテナが healthy になったときだけ入れ替えます。VPS 上でのビルドはありません。](https://cdn.prosamik.com/blogs/colima-docker-mac-build-nextjs-images/build-before-after-20261205.svg)

## 結論

1. Next.js アプリ用にマルチステージの Dockerfile を書き、`docker build --platform linux/amd64` でビルドします。多くの VPS は x86_64 だからです。
2. Apple Silicon の Mac では Colima を入れ、Rosetta 付きで起動します: `colima start --vm-type vz --vz-rosetta --cpu 8 --memory 16`。Docker Desktop と同じ Docker エンジンが動きますが、アプリもメニューバーのアイコンもありません。
3. イメージをレジストリに push します。GHCR は無料で、プライベートにもできます。サーバー側のログインには `read:packages` だけを持つトークンを使います。
4. Coolify では **Docker Image** ビルドパックを使い、push 時の自動デプロイをオフにして、API（`POST /api/v1/deploy`）でデプロイを起動します。
5. Next.js のビルドワーカー数（`experimental.cpus`）を、Docker VM のメモリに収まる数に絞ります。そうしないと、ビルドが "cannot allocate memory" で落ちます。

## 私の環境

- **本番:** 2 vCPU、メモリ 8 GB の VPS が1台です。x86_64 で、Coolify 上で Next.js アプリをいくつか動かしています。
- **この記事のアプリ:** このサイトです。ビルド時に約4,800ページ（10言語のブログ記事）をプリレンダリングする Next.js アプリです。
- **ビルドマシン1:** 自宅の古い Intel MacBook Air で、Ubuntu を入れています。x86_64、4コア、メモリ 7.3 GB です。
- **ビルドマシン2:** 普段使いの Mac です。Apple Silicon（arm64）、メモリ 24 GB です。

数字が違っても、手順は同じです。ビルドが動作中のアプリよりずっと多くのメモリを必要とする理由は、[Next.js のメモリ制限の記事](/blogs/nextjs-memory-limits-vps-coolify)のメモリの節で説明しています。

## ステップ1: 自宅の Linux 機でビルドする

いちばん楽なのは、サーバーと同じ CPU アーキテクチャのマシンでビルドすることです。古いノートは VPS と同じ x86_64 なので、そこで作ったイメージはそのままサーバーで動きます。

Mac 側のデプロイスクリプトは、次のことをします。

1. 作業ツリーを SSH 経由でその機械に送ります（`git ls-files` を `tar` にパイプします）。`node_modules`、`.next`、`.env` ファイルは送りません。
2. ビルド時の env ファイルは別に送り、BuildKit のシークレットとしてマウントします。イメージのレイヤーには残りません。
3. `docker build` を実行し、2つのタグ（コミットと `latest`）を push して、Coolify API を呼びます。

Dockerfile は普通のマルチステージの Next.js Docker 構成です。重要なのはビルドステージです。

```dockerfile
FROM node:22-bookworm-slim AS build
WORKDIR /app
ARG NEXT_BUILD_CPUS=2
ENV NEXT_BUILD_CPUS=$NEXT_BUILD_CPUS
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Server-side env for the build only: mounted, never copied into a layer.
RUN --mount=type=secret,id=buildenv,target=/app/.env.production,required=false \
    npm run build && npm prune --omit=dev --no-audit --no-fund
```

ビルドコマンドはこうです。

```bash
docker build --secret id=buildenv,src=.env.build \
  --build-arg NEXT_BUILD_CPUS=3 \
  -t ghcr.io/<you>/<app>:<commit> -t ghcr.io/<you>/<app>:latest .
```

`NEXT_BUILD_CPUS` は `next.config.ts` の `experimental.cpus` に渡され、ページをプリレンダリングするワーカーの数を決めます。ワーカーはそれぞれアプリのコピーをメモリに持つので、ビルドが収まるかどうかはこの数字で決まります。

```ts
experimental: {
  cpus: Number(process.env.NEXT_BUILD_CPUS) || 2,
},
```

結果は、1回のビルドにつき約**25分**（うち17.5分は3ワーカーでのプリレンダリング）で、そこに自宅からイメージをアップロードする約4分が加わります。遅いですが、VPS は落ち着いていました。それが狙いでした。

落とし穴は、ノートの電源を入れて、つながる状態にしておく必要があることです。スクリプトはまずローカルネットワークで試し、だめなら Cloudflare Tunnel 経由にします。`.local` のホスト名は mDNS でしか解決できず、有線と Wi-Fi のネットワークをまたげなかったからです。これをきっかけに、手元にあるもっと速いマシンを試すことにしました。

## ステップ2: Mac の問題、ARM と x86

私の Mac は Apple Silicon、つまり arm64 で、VPS は x86_64 です。ここから別々の問題が2つ出てきます。

1. **macOS は Linux コンテナをそのままでは動かせません。** コンテナはホストのカーネルを共有しますが、macOS には Linux カーネルがありません。Mac 上の Docker ツールは、どれも小さな Linux 仮想マシンを立てて、その中でコンテナを動かしています。
2. **その VM も arm64 です。** Mac で素の `docker build` を実行すると、arm64 のイメージができます。x86 のサーバーで動かすと `exec format error` で失敗します。サーバーのアーキテクチャは `docker build --platform linux/amd64` で指定する必要があります。

つまり、VM は x86_64 のコードを実行できなければなりません。方法は2つあります。

- **QEMU エミュレーション**は、すべての命令をソフトウェアで変換します。どこでも動きますが何倍も遅く、大きな Next.js のビルドだと何時間もかかったりメモリ不足になったりします。
- Apple の x86 変換機能である **Rosetta** は、Apple の Virtualization.framework を通して Linux VM の中でも動きます。ずっと速いです。Docker Desktop も Colima も使えます。

![Apple Silicon Mac のレイヤー構成の図。arm64 の macOS には Linux カーネルがないので、ネイティブのコンテナは動きません。Apple の Virtualization.framework が、Docker エンジンを載せた arm64 の Linux VM を動かします。これは Colima（Lima 経由）か Docker Desktop が提供します。VM 内の Rosetta が x86_64 の命令を ARM に高速で変換するので、docker build --platform linux/amd64 では node、npm、next build が x86_64 のコードとして動きます。できあがった linux/amd64 イメージは x86_64 の VPS でそのまま動きます。arm64 のイメージだと、そこでは exec format error で失敗します。Rosetta がなければ QEMU エミュレーションで動きますが、何倍も遅くなります。](https://cdn.prosamik.com/blogs/colima-docker-mac-build-nextjs-images/mac-virtualization-layers-20261205.svg)

## ステップ3: Docker Desktop

最初に試すのは当然 Docker Desktop でした。`brew install --cask docker-desktop` で入れて、起動して、ビルドします。Apple Silicon では Rosetta が最初からオンです。

動きはしましたが、その前に2つつまずきました。

1. **ビルドが4,803ページ中625ページ目で落ちました。** エラーは `failed to receive status: rpc error: code = Unavailable desc = error reading from server: EOF` です。メッセージにメモリのことは書かれていませんが、原因はメモリでした。以前のインストールの古い設定で VM のメモリが 3.8 GB しかなく、Next.js のワーカーがそれを使い切り、VM 内の Docker エンジンが強制終了されたのです。Settings > Resources でメモリを 15 GB に上げたら、同じビルドが通りました。
2. **設定をスクリプトから変えられませんでした。** Docker Desktop は設定を `~/Library/Group Containers/` 以下のファイルに持っていて、macOS が保護しています。ターミナルから読むと `Operation not permitted` で失敗します。メモリ、Rosetta、ログイン時の起動は、アプリ上でクリックして設定するしかありません。

15 GB、3ワーカーで、プリレンダリングは **9.6分**、ビルド全体は約 **11分** でした。すべての命令が Rosetta を通るのに、ノートの2倍以上速いです。

気に入らなかったのは、Docker Desktop が動いている間ずっとメニューバーにクジラのアイコンが出ることと、ログイン時に起動したがることです。私が Docker を使うのは、デプロイのたびに数分だけです。`docker desktop start` と `docker desktop stop` があるので、スクリプトから起動と停止はできます。それでも、裏方の仕事のためにフルのデスクトップアプリを使うことになります。

## ステップ4: 最終的に残した Docker Desktop 代替、Colima

[Colima](https://github.com/abiosoft/colima) は無料でオープンソースのコマンドラインツールで、Docker エンジンを載せた Linux VM を動かします。土台は [Lima](https://lima-vm.io/)（macOS 向けの Linux 仮想マシン）です。アプリもウィンドウもメニューバーのアイコンもありません。使うのは同じ `docker` コマンド、同じ Dockerfile、同じレジストリログインで、できあがるイメージも同一です。中のエンジンが、Docker Desktop や Linux サーバーと同じものだからです。

手に入らないのは、Docker Desktop のダッシュボード、拡張機能、Docker Scout、Kubernetes のスイッチです。ビルドスクリプトには、どれも要りません。

セットアップはこうです。

```bash
brew install colima docker docker-buildx docker-credential-helper
colima start --vm-type vz --vz-rosetta --arch aarch64 --cpu 8 --memory 16 --disk 60
docker run --rm --platform linux/amd64 alpine uname -m   # prints x86_64
colima stop
```

`--vm-type vz` は Apple の Virtualization.framework を使い、`--vz-rosetta` は x86 イメージ用に Rosetta をオンにします。設定はただのフラグなので、スクリプトから指定できます。最初の `colima start` で VM が作られ、次からは再利用されます。

私のデプロイスクリプトでは、Mac でのビルド時に VM を起動し、ビルドして、ビルドが失敗したときも含めて、また停止します。

```bash
start_vm() {
  docker info >/dev/null 2>&1 && return    # already running: leave it alone
  colima start --vm-type vz --vz-rosetta --arch aarch64 --cpu 8 --memory 16 --disk 60
  STARTED_VM=1
}
stop_vm() { [ "${STARTED_VM:-}" = 1 ] && colima stop; }
trap stop_vm EXIT
```

### Colima のビルド時間

| 構成 | ワーカー数 | プリレンダリング | ビルド全体 |
| --- | --- | --- | --- |
| Colima、12 GB | 3 | 13.4分 | 約14分 |
| Colima、16 GB | 4 | 6.6分 | 8分22秒 |
| Colima、16 GB | 8 | 9.5分 | 約11分 |

ワーカーを増やしても速くはなりません。8にすると、ワーカー、Next.js のメインプロセス、Rosetta が VM の 8 CPU を奪い合い、プリレンダリングは6.6分ではなく9.5分かかりました。この Mac では4がちょうどいい数です。

16 GB、4ワーカーなら、デプロイ全体（ビルド、GHCR へのアップロード、Coolify の入れ替え）は約 **12分**です。自宅のノートでは約30分、VPS 自体では他のアプリを巻き込みながら20分以上かかっていました。ビルド中は、Mac の 24 GB のうち 16 GB を VM が使います。停止中は何も使いません。

## Colima、Docker Desktop、Linux 機の比較

| | 自宅の Linux 機 | Docker Desktop | Colima |
| --- | --- | --- | --- |
| x86 イメージのビルド | ネイティブ | Rosetta 経由 | Rosetta 経由 |
| ビルド全体（このサイト） | 約25分 | 約11分（15 GB） | 約8.5分（16 GB） |
| GUI やメニューバーのアイコン | なし | あり（動作中） | なし |
| スクリプトからの設定 | 可能 | 不可（保護されたファイル） | 可能（フラグ） |
| 電源オンと接続が必要 | はい | いいえ | いいえ |
| Mac のメモリを使う | いいえ | はい（動作中） | はい（動作中） |
| 価格 | 手持ちのハードウェア | 個人と小規模事業は無料 | 無料、オープンソース |

**OrbStack** は、もうひとつの人気の Docker Desktop 代替です（「orbstack vs docker desktop」はよく検索されています）。Rosetta に対応した、速くて完成度の高い Mac アプリで、個人利用は無料です。私は GUI がまったくないものがよかったので試していません。Colima ならまさにそれが手に入ります。

## Coolify との組み合わせ

Coolify は、Git からビルドする代わりに、ビルド済みのイメージを動かせます。設定するのは4つで、どれも一度は失敗しました。

**1. プライベートイメージには、サーバー側のレジストリログインが必要です。** 私の GHCR パッケージはプライベートなので、サーバーをログインさせるまで Coolify の pull は失敗しました。`read:packages` だけを持つ GitHub トークンを使い、Coolify のために Docker を動かしているユーザーでログインします。標準的なインストールなら root です。

```bash
sudo docker login ghcr.io -u <github-user> --password-stdin < token.txt
```

最初に普通のユーザーで試したところ、`error saving credentials: ... permission denied` で失敗しました。そのユーザーの `~/.docker` フォルダが root の所有だったからです。ビルドマシンには、push 用に `write:packages` を持つ別のトークンが必要です。

**2. 既存のアプリではビルドパックを切り替えられません。** Coolify API でアプリを Railpack から Docker Image に変えようとしたら、`The selected build pack is invalid` と出ました。新しく Docker Image のアプリを作ってドメインを移せば動きますが、1分ほどのダウンタイムが出て、env をすべてコピーし直す必要があります。私は、行のバックアップを取ってから、Coolify 自身のデータベースの設定を書き換えました。動きますが、本番データベースの直接編集です。元に戻せる自信がある場合だけにしてください。

**3. Coolify のヘルスチェックには、コンテナ内に curl が必要です。** コンテナの中で `curl`（または `wget`）を実行します。`node:*-slim` イメージにはどちらもないので、デプロイのたびに unhealthy と判定されてロールバックされます。ランタイムステージに1行足してください。

```dockerfile
RUN apt-get update && apt-get install -y --no-install-recommends curl && rm -rf /var/lib/apt/lists/*
```

**4. デプロイは API で行い、push 時のデプロイはオフにします。** そうしないと、`git push` のたびにデプロイが始まります。デプロイのエンドポイントはいまは POST で、GET だと `405` と `This endpoint has changed to a POST request.` が返ります。

```bash
curl -X POST -H "Authorization: Bearer $COOLIFY_TOKEN" \
  "https://<your-coolify>/api/v1/deploy?uuid=<app-uuid>&force=false"
```

トークンに必要なのは **deploy** 権限だけです。プロジェクトの gitignore 済みの `.env` に入れておき、`.env.example` にはプレースホルダー付きで変数を書いてあります。

## デプロイスクリプトの順序

`npm run deploy` はビルドする場所を選びます。Coolify はビルドしません。

![npm run deploy の流れの図。この Mac に Colima か Docker Desktop があれば、Mac でビルドします（VM を起動し、linux/amd64 でビルドし、失敗したら1回だけ再試行し、push して、VM を停止します）。なければ、まず LAN 上の自宅 Linux 機を試し、次に Cloudflare Tunnel 経由で試して、そこでビルドします（ソースを送り、ビルドし、push して、prune します）。どちらも使えなければエラーで止まり、サイトは今のイメージのまま動き続けます。どちらのビルドも Coolify API のデプロイで終わります。VPS は latest を pull し、healthy になったらコンテナを入れ替えます。Coolify はビルドしません。git push はコードのバックアップだけです。](https://cdn.prosamik.com/blogs/colima-docker-mac-build-nextjs-images/deploy-build-host-flow-20261205.svg)

`BUILD_HOST=<host>` を付けると Linux 機を強制できます。Mac で録画中のときに使っています。すべて失敗しても、失うものはありません。稼働中のサイトは、すでに持っているイメージのまま動き続けます。ロールバックするときは、Coolify のイメージタグを古いコミットタグに変えて、再デプロイします。

## やらかした失敗と対処

| 起きたこと | 原因 | 対処 |
| --- | --- | --- |
| デプロイのたびに、VPS 上の別アプリが 503 を返した | 8 GB のサーバーで `next build` がメモリ約 3.3 GB と CPU のほとんどを20分以上使った | 別の場所でビルドして、イメージを pull する |
| 最初のビルドが失敗した: "Google OAuth is not configured" | ビルドにはサーバー側の env 変数が必要だが、Coolify にしかなかった | `.env.build` を BuildKit のシークレットとしてマウントする |
| イメージが1レイヤーで 3 GB になり、push のたびに 3 GB をアップロードした | 依存関係とアプリが同じ `COPY` に入っていた | 本番用の依存関係のステージを分け、`COPY --exclude=node_modules --exclude=.next/cache` を使う。649 MB と 1.1 GB の2レイヤー、合計 2.7 GB になった |
| 自宅の機械への `ssh` が失敗した | `.local` の名前は mDNS でしか解決できない | Cloudflare Tunnel にフォールバックする |
| Mac のビルドが `error reading from server: EOF` で落ちた | Docker VM のメモリ不足（3.8 GB） | VM のメモリを増やし、ワーカー数を絞る |
| ターミナルから Docker Desktop の設定を変えられなかった | macOS が設定ファイルを保護している | Colima にする。設定はフラグ |
| もっと大きなアプリのテストビルドが "Collecting page data using 7 workers" で `cannot allocate memory` により落ちた | Next.js は CPU 数マイナス1のワーカーを起動する。8 CPU だと、大きなサーバーバンドルのコピーが7つできる | `experimental.cpus` を絞る（12 GB なら2ワーカーが収まった） |
| Colima を起動するたびに最初のビルドが失敗した。Google Fonts のダウンロードが "issue establishing a connection" で終わった | 起動直後は、最初の x86 プログラムが Rosetta 上で遅く動き（変換キャッシュが空）、フォントのダウンロードが諦めてしまう。2回目はいつも成功した | ビルド前にウォームアップする。Google Fonts から取得する短い x86 の Node コンテナを動かす。バックアップとして、ビルド側も1回だけ再試行する |
| `colima delete` でもほとんどディスクが空かなかった | Colima はデフォルトでデータディスクを残す | `colima delete --data` |
| Docker Desktop をアンインストールしたらレジストリログインが壊れた | `credsStore: desktop` は Docker Desktop に付属するヘルパーを指している | `brew install docker-credential-helper` をして、`"credsStore": "osxkeychain"` に設定し、ログインし直す |
| デプロイ手順が 405 を返した | Coolify のデプロイエンドポイントがいまは POST | `curl -X POST` |

## Mac でビルドするメリットとデメリット

**メリット**

- 速い: 自宅ノートで25分、VPS で20分以上かかっていたビルドが 8.5分です。
- VPS はイメージを pull して動かすだけなので、デプロイで他のアプリが飢餓状態になりません。
- GitHub Actions の利用時間はかからず、電源を入れておく追加のマシンも要りません。
- ビルドごとにコミットタグが付くので、ロールバックは古いタグを選ぶだけです。

**デメリット**

- その数分間、Mac は忙しくなります。ファンが回り、メモリを 16 GB 使います。
- ディスク: VM のディスクとビルドキャッシュが容量を食います。2つ目の大きなアプリをテストしたあと、空き容量が 46 GB から 11 GB になりました。`colima delete --data` で戻りました。
- 自宅回線から 1 GB のレイヤーをアップロードするには、数分かかります。
- パイプラインは自分で持つことになります。Coolify や GHCR が何かを変えたとき（POST エンドポイントのように）、スクリプトの修正が必要です。

## 大きなアプリを先にテストする

2つ目のアプリをこの構成に移す前に、Colima で一度ビルドしてみました。学んだことは2つあります。

1. **ワーカー数に気をつけてください。** Next.js は、ページデータの収集とプリレンダリングに、CPU 数マイナス1のワーカーを使います。VPS は 2 CPU なので、使われるワーカーは常に1つだけでした。Mac の VM は 8 CPU あり、7つ起動して、メモリ不足になりました。2ワーカーにするとビルドは14分で終わりました。VPS では約40分かかります。
2. **ビルド以外に、ビルド中に何をするか確認してください。** そのアプリは、`docker build` の間にデータベースのマイグレーションを実行し、静的アセットを CDN に公開します。本番の設定でテストビルドをしていたら、本番が書き換わっていたはずです。私は開発用の `.env` と、CDN アップロードをオフにした状態でテストし、そのあとイメージをローカルで動かして、ヘルスチェックのエンドポイントとページを確認しました。

## よくある質問

### Colima は Docker と同じものですか？
Colima は、Linux VM の中で同じ Docker エンジン（`dockerd`）を動かします。そのため `docker` コマンド、Dockerfile、buildx、レジストリログインはすべて同じように動き、イメージも同一です。省かれているのは、エンジンの周りにあるデスクトップアプリの部分、つまりダッシュボード、拡張機能、メニューバーのアイコンです。

### Colima と Docker Desktop はどちらを使うべきですか？
GUI、拡張機能、ワンクリックの Kubernetes がほしいなら Docker Desktop です。Docker をターミナルやスクリプトから使うなら、Colima のほうが軽く、アイコンもなく、設定もコマンドラインのフラグです。私のビルドでは、16 GB の Colima が、試した構成の中でいちばん速かったです。

### M1、M2、M3 の Mac で linux/amd64 イメージをビルドするにはどうしますか？
Rosetta を有効にした VM で Docker を動かし（Colima は `--vz-rosetta`、Docker Desktop は "Use Rosetta for x86_64/amd64 emulation"）、`docker build --platform linux/amd64` でビルドします。platform フラグを付けないと arm64 のイメージができ、x86 のサーバーでは `exec format error` で失敗します。

### Docker ビルドが "error reading from server: EOF" で失敗したのはなぜですか？
たいていは Docker VM のメモリが足りなくなり、ビルドの途中でエンジンが強制終了されたのが原因です。VM のメモリを増やすか、ビルドの並列度を下げてください。Next.js なら `experimental.cpus` を下げます。

### Coolify は GHCR のプライベートイメージを pull できますか？
できます。`read:packages` を持つトークンで、Coolify が Docker を動かしているユーザー（標準的なインストールなら root）として、サーバーの Docker を `ghcr.io` にログインさせます。そのあと Docker Image ビルドパックで、イメージ名とタグを指定します。

### まだ GitHub Actions は必要ですか？
いいえ。イメージは自分のマシンでビルドして、レジストリに直接 push します。`git push` はコードのバックアップだけです。

## 次のステップ

VPS 上で Next.js アプリがメモリ不足を繰り返すなら、[Coolify で Next.js のメモリ制限を設定した方法](/blogs/nextjs-memory-limits-vps-coolify)と[heap out of memory の監視](/blogs/nextjs-heap-out-of-memory-coolify-watchdog)を読んでください。Coolify のデプロイがヘルスチェックで失敗し続けるなら、[Coolify のヘルスチェックの記事](/blogs/coolify-healthcheck-nextjs-docker-railpack)に、よくある原因をまとめています。
