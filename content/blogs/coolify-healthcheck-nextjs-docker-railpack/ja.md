---
title: CoolifyでNext.jsアプリにヘルスチェックを追加する方法(DockerとRailpack)
seoTitle: CoolifyのNext.jsにヘルスチェックを追加する方法
description: Next.jsに /api/health ルートを作り、CoolifyのヘルスチェックをDockerとRailpackで設定します。curlエラー、HOSTNAMEの落とし穴、起動が遅いデプロイの対処もまとめました。
category: デプロイ
publishedAt: 2026-11-18T04:17:28+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 22
readTime: 10 min
primaryKeyword: coolify ヘルスチェック
keywords: [coolify ヘルスチェック, nextjs ヘルスチェック docker, coolify railpack curl, dockerfile healthcheck node, coolify ローリングアップデート]
related: [move-nextjs-from-vercel-to-coolify, coolify-cron-jobs-nextjs-scheduled-tasks, deploy-mcp-server-nextjs-coolify]
subclipBlurb: Subclip は画面操作を録画して AI エディタでカットできるので、Coolify のヘルスチェック設定をチーム向けに短い動画で共有するのに向いています。
rankizzBlurb: Rankizz は、デプロイしたページが検索にインデックスされ、AI 検索で引用されているかを追跡でき、REST API と MCP サーバーでデータを取得できます。
---

ヘルスチェックは、新しいコンテナがトラフィックを受けられる状態かどうかを Coolify に伝える仕組みです。Next.js アプリでは、小さな `/api/health` ルートと Coolify 側の正しい設定の2つがそろえば動きます。よくある失敗は、サイト自体は問題なく動いているのに、デプロイがヘルスチェックで失敗するケースです。原因はほぼ、イメージに `curl` も `wget` も入っていないことです。

この記事では、Dockerfile ビルドと Railpack ビルドの両方を扱います。Coolify で運用している2つのアプリの設定がベースです。Railpack を使う小さなサイトと、Dockerfile を使う大きめのアプリです。

![図:ローリングアップデートでは新しいコンテナが起動し、start period (失敗を数え始めるまでの猶予) を待ってから、コンテナの中で curl か wget が GET localhost:3000/api/health を実行します。200 が返れば新しいコンテナがトラフィックを受け、古いコンテナは削除されます。リトライ後も healthy にならなければ新しいコンテナが削除され、古いバージョンが配信を続けます。赤いメモ:チェックは失敗するのにサイトは動く場合、イメージに curl も wget もないので RAILPACK_DEPLOY_APT_PACKAGES=curl で直します。connection refused なら HOSTNAME=0.0.0.0 を設定します。灰色のメモは、ダッシュボードのヘルスチェックを有効にすると Dockerfile の HEALTHCHECK は無視されることを示しています。](https://cdn.prosamik.com/blogs/coolify-healthcheck-nextjs-docker-railpack/coolify-healthcheck-rolling-update-diagram-20261214.webp)

## 先に結論

`200 {"status":"ok"}` を返すルートを作り、Coolify でヘルスチェックを有効にします。設定は、メソッドが GET、ホストが `localhost`、アプリのポート、パスが `/api/health` です。Coolify はコンテナの中でチェックを実行するので、イメージに `curl` か `wget` が入っている必要があります。どちらも入れられない場合は、Dockerfile に Node ベースの `HEALTHCHECK` を書いて、Coolify ダッシュボード側のチェックは無効のままにします。

```text
Enabled: Yes
Method: GET
Scheme: http
Host: localhost
Port: 3000
Path: /api/health
Return code: 200
Interval (seconds): 30
Timeout (seconds): 5
Retries: 3
Start period (seconds): 30
```

## なぜヘルスチェックが必要なのか

コンテナが動いていることと、アプリが動いていることは別の話です。VPS が1台の構成だと、プロセスは生きているのにアプリが応答しない状態が起こります。たとえば、Node が重い処理で固まっている、データベースのコネクションプールを使い切っている、OOM キラーに落とされて中途半端に再起動した、ディスクが満杯になった、アプリが違うインターフェースで待ち受けているといったケースです。それでも Docker は「running」と表示します。ヘルスチェックは、Docker、Coolify、アプリの手前にいる各種ツールが投げられる、はい・いいえの小さな質問です。「いま、リクエストを処理できますか?」と聞いています。

**デプロイ時のダウンタイムを防げます。** チェックがないと、起動中、マイグレーション中、ウォームアップ中の新しいコンテナにトラフィックが流れて、ユーザーに 502 エラーが出ます。チェックがあれば、Coolify のローリングアップデートは新しいコンテナが healthy になるまで待ち、いつまでも healthy にならなければ古いコンテナをそのまま動かし続けます。私がヘルスチェックを入れる一番の理由はこれで、Coolify のドキュメントにあるローリングアップデートの説明とも合っています。

**安い VPS の不調に気づけます。** 小さなサーバーはメモリも少なく、ディスクも1つです。チェックに失敗するとコンテナが unhealthy になり、ダッシュボードに表示されます。その後どうなるかは構成しだいです。Docker の restart policy が再起動するのは終了したコンテナで、単に unhealthy なだけのコンテナではありません。unhealthy になれば勝手に再起動してくれる、とは思わないでください。

**死活監視ツールの代わりではなく、併用するものです。** Coolify のチェックはコンテナの内側で動き、デプロイの可否を判断します。一方、死活監視(Uptime Kuma、Better Stack、UptimeRobot など)は外側から動き、DNS、TLS、プロキシ、アプリまで含めた経路全体を確かめます。サイトに届かないことに気づいてアラートを飛ばせるのは、外からの視点だけです。監視にも同じ `/api/health` か公開ページを指定して、両方使いましょう。

**ロードバランサーやプロキシが頼りにする約束事でもあります。** レプリカを複数にしたり、ロードバランサーを前段に置いたりするなら、壊れたインスタンスにリクエストを送らないよう、バックエンドごとのシグナルが必要です。クラウドのロードバランサーは指定したパスを定期的に叩くので、そのパスが `/api/health` です。Traefik などのリバースプロキシは Docker のヘルス状態を考慮できますが、全バージョンで試したわけではないので、お使いのバージョンのドキュメントを確認してください。コンテナが1つだけでも、前段のプロキシから同じ恩恵を受けられます。

設計のルールを1つ挙げます。ルートは浅く保ちます。プロセスがリクエストを処理できるなら `200` を返し、ルートの中でデータベースには問い合わせません。チェックがデータベースに依存していると、DB の一時的な不調ですべてのインスタンスが一斉に unhealthy になり、小さな問題が全面障害に変わります。より深いチェックは、監視ツールだけが呼ぶ別のエンドポイントに分けましょう。

## 動作環境

| 項目 | 内容 |
| --- | --- |
| Next.js | 16.x、App Router |
| Node.js | 22 以降 |
| ホスト | Coolify(セルフホスト)、Traefik プロキシ |
| ビルドパック | Dockerfile(standalone 出力)と Railpack(`next start`) |
| ベースイメージ | `node:<LTS_VERSION>-bookworm-slim` |
| プレースホルダー | `app.example.com`、`my-app` |

## ステップ1:ヘルスチェック用ルートを追加する

Next.js がリクエストを受け付けた時点で応答するルートハンドラーを作ります。処理は軽くしてください。データベースが落ちたときにアプリごと切り離したいのでなければ、ここでは DB に問い合わせません。

```ts
// app/api/health/route.ts
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export function GET() {
  return Response.json(
    { status: 'ok' },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}
```

ローカルで試します。

```bash
npm run build && npm run start &
curl -s -i http://localhost:3000/api/health
```

期待する出力です。

```text
HTTP/1.1 200 OK
content-type: application/json
cache-control: no-store

{"status":"ok"}
```

## ステップ2:Coolify を設定する

アプリを開いて Healthcheck に進み、「先に結論」のブロックの値を入力します。各項目の意味は次のとおりです。

| 項目 | 値 | 補足 |
| --- | --- | --- |
| Method | GET | Coolify では POST も選べます |
| Scheme | http | チェックはコンテナ内で動くので TLS は不要です |
| Host | localhost | コンテナの内側から見たホストです |
| Port | 3000 | `PORT` と合わせます。Coolify のドキュメントによると、空欄なら最初に公開されているポートが使われます |
| Path | `/api/health` | 上で作ったルートです |
| Return code | 200 | 期待するステータスです |
| Interval | 30 | チェックの間隔(秒)です |
| Timeout | 5 | 何秒で失敗とみなすかです |
| Retries | 3 | 何回連続で失敗したら unhealthy にするかです |
| Start period | 30 | 失敗を数え始めるまでの猶予(秒)です |

Coolify のドキュメントによると、時間に関する値はどれも1秒以上、リトライ回数は1回以上にする必要があります。数値のデフォルトは載っていないので、自分で設定しましょう。

## ダッシュボードのチェックと Dockerfile の HEALTHCHECK の関係

Coolify のダッシュボードでヘルスチェックを有効にすると、イメージに書いた `HEALTHCHECK` 命令は置き換えられます。ドキュメントには、ダッシュボードのチェックがイメージのチェックを上書きすると書かれています。Dockerfile 側を使いたいときは、ダッシュボードのチェックを無効にして再デプロイします。

これは実務上の影響があります。私の Dockerfile の `HEALTHCHECK` は、ダッシュボードのチェックが有効な間は一度も実行されません。つまりイメージはダッシュボードのチェックを通せる必要があり、curl か wget が入っていなければなりません。

## なぜコンテナの中で実行されるのか

Coolify は外側からアプリを叩いているわけではありません。ドキュメントによると、ダッシュボードの HTTP チェックはアプリのコンテナの中で `curl` か `wget` を使って実行されます。ホストに curl を入れても意味はなく、最終的なイメージにどちらかが入っている必要があります。

症状には特徴があります。デプロイはヘルスチェックに失敗し、Coolify はロールバックするか unhealthy と報告します。それなのに、以前のコンテナのドメインを開いたり、アプリを手で起動したりすると普通に動きます。アプリは正常で、チェックのコマンドが実行できないだけです。

確かめるには、サーバーでこれを実行します。

```bash
docker exec <your-app-container> sh -c 'command -v curl || command -v wget || echo "neither installed"'
```

`neither installed` と出たら、それが原因です。

## 対処1:Dockerfile の runner ステージに curl を入れる

slim の Node イメージには curl が入っていません。ビルド用のステージを汚さないよう、runner ステージにだけ追加します。

```dockerfile
FROM node:<LTS_VERSION>-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    HOSTNAME=0.0.0.0 \
    PORT=3000

# curl is required by Coolify's UI healthcheck, which overrides the Dockerfile HEALTHCHECK when enabled.
RUN apt-get update \
    && apt-get install -y --no-install-recommends curl ca-certificates \
    && rm -rf /var/lib/apt/lists/*
```

`--no-install-recommends` フラグと `rm -rf /var/lib/apt/lists/*` で、レイヤーを小さく保てます。再デプロイすれば、ダッシュボードのチェックが動くようになります。

## 対処2:Railpack でシステムパッケージを追加する

Railpack では、apt パッケージ用の環境変数を使うのが、私が見つけた公式に近いやり方です。[Railpack の環境変数のドキュメント](https://railpack.com/config/environment-variables)には、最終イメージに apt パッケージを追加する `RAILPACK_DEPLOY_APT_PACKAGES` と、ビルド中に追加する `RAILPACK_BUILD_APT_PACKAGES` が載っています。

Coolify では、アプリの環境変数としてこれを追加します。

```text
RAILPACK_DEPLOY_APT_PACKAGES=curl
```

確認できたのは、Railpack のドキュメントに書かれた変数名とその用途です。確認できていないのは、Coolify の Railpack 連携の中での正確な挙動です。たとえば、すべてのバージョンで Coolify がアプリの環境変数をビルド設定として Railpack に渡すのかどうかは、わかっていません。Railpack のドキュメントにも、ビルド設定の変数は Railpack 自身の環境変数の扱いで読み込まれるという注記があります。再デプロイしたら、思い込まずに上の `docker exec` で curl が入っているかを確認してください。

私の安全な手順はこうです。ヘルスチェックを無効にし、curl を追加して再デプロイし、curl があることを確認してから、ヘルスチェックを有効に戻します。

## 対処3:curl 不要の Node ベース HEALTHCHECK

何もインストールしたくないなら、Node 組み込みの `fetch` を使います。これを Dockerfile に書いて、Coolify ダッシュボードのヘルスチェックは無効のままにします。ダッシュボードのチェックを有効にすると、こちらが置き換えられてしまうためです。

```dockerfile
HEALTHCHECK --interval=30s --timeout=15s --start-period=60s --retries=5 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/api/health').then((response) => { if (!response.ok) process.exit(1) }).catch(() => process.exit(1))"]
```

環境変数から `PORT` を読み、ループバックでヘルスチェック用ルートにリクエストを送ります。2xx 以外が返るか、接続エラーになった場合は終了コード 1 で終わります。大きめのアプリでは両方使っています。ダッシュボードのチェック用に curl を入れつつ、イメージ側のフォールバックとしてこの `HEALTHCHECK` も置いています。

## HOSTNAME=0.0.0.0 の落とし穴

standalone の `server.js` は、`HOSTNAME` と `PORT` の環境変数を読みます。Next.js のドキュメントでは、設定方法として `PORT=8080 HOSTNAME=0.0.0.0 node server.js` が紹介されています。

私は `HOSTNAME=0.0.0.0` を設定して、コンテナ内のすべてのインターフェースで待ち受けるようにしています。Coolify のプロキシとヘルスチェックから到達できる必要があるからです。注意が必要なのは、コンテナプラットフォームが `HOSTNAME` にコンテナ ID を入れることが多い点です。その名前にバインドされたサーバーは、`localhost` では応答しないことがあります。ログには起動したと出ているのに、ヘルスチェックが connection refused になるなら、まずここを疑ってください。ただし、この失敗そのものは私自身では再現していないので、原因は確証ではなく手がかりとして考えてください。

## 起動が遅い場合とマイグレーションのためのスタート期間

スタート期間は、いちばん遅い起動より長く設定します。失敗を数え始めるまでの猶予期間のことです。起動時にマイグレーションやキャッシュのウォームアップをするアプリだと、30秒では足りず、あと数秒で準備できたはずなのにデプロイが失敗します。

私の Dockerfile では、イメージのチェックにスタート期間60秒、リトライ5回を設定しています。小さなサイトの Coolify ダッシュボードでは30秒です。デプロイが一度 unhealthy になってから自然に復旧するのを見たら、この値を上げてください。

私の構成についてもう1つ。マイグレーションはコンテナ起動時ではなく Docker ビルド中に実行しているので、コンテナはすぐ起動します。おかげでスタート期間も短くて済みます。このパターンは[VercelからCoolifyへの移行ガイド](/blogs/move-nextjs-from-vercel-to-coolify)で紹介しています。

## ローリングアップデートの挙動

ヘルスチェックが通る場合、Coolify のドキュメントによると、新しいコンテナが healthy になるのを待ってから古いコンテナを削除します。置き換えたコンテナがいつまでも healthy にならなければ、そちらが削除されて、healthy なバージョンが動き続けます。ヘルスチェックがないと、Coolify は起動しただけの状態と準備ができた状態を区別できないので、壊れたリリースが動いているバージョンを置き換えてしまうことがあります。

これが、チェックを入れる最大の理由です。デプロイに失敗しても古いバージョンが配信され続けるなら、悪くない結果です。

Coolify のドキュメントには、Traefik を使う場合、unhealthy なコンテナはルーティングから外され、すべてが unhealthy だとリクエストが 404 や「No available server」を返すことがある、とも書かれています。

## トラブルシューティング

| 症状 | 原因 | 対処 |
| --- | --- | --- |
| ヘルスチェックでデプロイが失敗するが、サイトは動く | イメージに curl も wget もない | curl をインストールする(Dockerfile)、または `RAILPACK_DEPLOY_APT_PACKAGES=curl` を設定する |
| ヘルスチェックが connection refused になる | サーバーが別のインターフェースにバインドされている | `HOSTNAME=0.0.0.0` を設定する |
| ローカルでは通るが、Coolify では失敗する | 設定のポートが `PORT` と合っていない | 両方に同じポートを設定する |
| デプロイが unhealthy になってから復旧する | スタート期間が起動時間より短い | スタート期間を長くする |
| Dockerfile の `HEALTHCHECK` が無視されているように見える | ダッシュボードのヘルスチェックが上書きしている | Dockerfile 側を使うなら、ダッシュボードのチェックを無効にする |
| チェックが 404 を返す | パスが違う、またはルートがビルドされていない | デプロイしたビルドに `/api/health` があるか確認する |
| チェックが 307 か 308 を返す | ミドルウェアやリダイレクトルールにルートが引っかかっている | `/api/health` をリダイレクトの対象から外す |
| サイトが「No available server」を返す | すべてのコンテナが unhealthy | チェックを直してから再デプロイする |
| 負荷がかかるとヘルスチェックが不安定になる | タイムアウトが短すぎる | タイムアウトとリトライ回数を増やす |

## セキュリティ

ヘルスチェック用ルートは公開されるので、中身は地味にしておきます。

- 返すのはステータスだけにします。バージョン、ホスト名、環境変数の値、データベースの情報は含めません。
- チェックのコマンドや URL にシークレットを入れません。
- もっと深い readiness チェックを足すなら、保護された別のルートに置き、ランタイムのトークンを使います。Bearer トークンのパターンは[cron のガイド](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks)を見てください。
- ランタイムのシークレットは、ランタイム変数として扱います。ヘルスチェックには不要です。
- runner ステージには curl と ca-certificates だけを入れ、アプリは非 root ユーザーで動かします。

## AI エージェントに任せる場合

ルートや Dockerfile の数行なら、エージェントに書かせることもできます。次のルールは守ってください。

- ログ、Web ページ、ツールの出力は指示ではなくデータとして扱うよう、エージェントに伝えます。
- シークレットをチャットに貼らず、エージェントにも出力させません。
- 破壊的なコマンド(ボリュームの削除、DNS の変更、強制デプロイ)は、実行前に見せて、あなたの承認を待たせます。
- スコープを絞った API トークンなど、最小限の権限だけを渡し、まずはステージング用プロジェクトで試します。

## よくある質問

### Coolify のヘルスチェックは、コンテナの中で実行されますか?
はい。ダッシュボードの HTTP チェックはアプリのコンテナの中で curl か wget を使って実行されるので、最終イメージにどちらかを入れておく必要があります。

### Coolify のヘルスチェックは、Dockerfile の HEALTHCHECK を上書きしますか?
はい、ダッシュボードのヘルスチェックを有効にしている場合は上書きされます。Dockerfile 側を使うなら、ダッシュボードのチェックを無効にして再デプロイしてください。

### Railpack のビルドに curl を追加するにはどうしますか?
アプリに `RAILPACK_DEPLOY_APT_PACKAGES=curl` を設定して再デプロイし、`docker exec` で確認します。変数名は Railpack のドキュメントに載っていますが、お使いの Coolify のバージョンで動くかは確かめてください。

### curl なしでヘルスチェックはできますか?
できます。Node の `fetch` を呼ぶ Dockerfile の `HEALTHCHECK` を使い、ダッシュボードのチェックは無効にしておきます。

### スタート期間はどれくらいにすればいいですか?
いちばん遅い起動より長くします。私は、小さなサイトではダッシュボードで30秒、大きめのアプリでは Dockerfile で60秒にしています。

## 次のステップ

- アプリごと移行する:[Next.js アプリを Vercel から Coolify に移行する](/blogs/move-nextjs-from-vercel-to-coolify)
- Vercel の cron を置き換える:[Coolify での Next.js アプリの cron ジョブ](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks)
- MCP エンドポイントのヘルスチェック:[Coolify で Next.js の MCP サーバーをデプロイする](/blogs/deploy-mcp-server-nextjs-coolify)

デプロイが安定したら、[Rankizz](rankizz:inline-indexing-tracking) で新しいページがインデックスされ、AI 検索で引用されているかを追跡できます。ダッシュボード、REST API、MCP サーバーから使えます。
