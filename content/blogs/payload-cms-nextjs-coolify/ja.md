---
title: Payload CMS を Next.js と一緒に Coolify へデプロイする方法(Docker、Postgres)
seoTitle: Payload CMS を Next.js と一緒に Coolify へデプロイする方法
description: Next.js アプリに組み込んだ Payload CMS を Coolify にデプロイします。standalone の Dockerfile、PAYLOAD_SECRET と DATABASE_URL、Postgres、アップロード保存先、ヘルスチェックまで解説します。
category: セルフホスティング
publishedAt: 2026-11-18T21:54:00+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 43
readTime: 10 min
primaryKeyword: payload cms coolify デプロイ
keywords: [payload cms coolify デプロイ, payload cms docker, payload nextjs standalone, payload cms postgres, payload cms セルフホスト]
related: [coolify-healthcheck-nextjs-docker-railpack, move-nextjs-from-vercel-to-coolify, postgres-backups-coolify, nextjs-cloudflare-r2-cdn-wrangler]
subclipBlurb: Subclip は画面デモの録画と編集ができるので、これから使う編集者向けに Payload の管理画面を短く案内する動画づくりに便利です。
rankizzBlurb: Rankizz は CMS で公開したページの検索順位や AI 検索での引用を追跡できるので、編集者がどのコンテンツが成果を出しているか確認できます。
---

Payload は Next.js アプリの中で動く CMS です。つまりデプロイするのは、データベースとアップロード用の保存先を備えた Next.js アプリということになります。Coolify なら、アプリ 1 つ、Postgres リソース 1 つ、あとは実行時の変数をいくつか設定するだけです。この記事は Payload の公式デプロイドキュメントに沿って、Coolify の Dockerfile ビルドパックがどこに入るのかを説明します。

先にお断りしておくと、この記事のために Payload を実際にデプロイしたわけではありません。Payload に関する事実は公式のデプロイページに基づいています。Coolify と Docker まわりは、自分の Next.js を Coolify にデプロイしてきた経験を、特定のプロジェクトに依存しない形で書いています。

![図:GitリポジトリはCoolifyのDockerfileビルドパック(output: standalone)でビルドされ、Coolifyプロジェクト内のNext.js + Payloadコンテナとしてポート3000でnode server.jsを動かします。app.example.com/adminにはCoolifyプロキシ経由のHTTPSで届きます。ランタイム変数PAYLOAD_SECRETとDATABASE_URLをアプリに渡し、DATABASE_URLは内部のPostgresを指します。アップロードはストレージプラグインに送り、デプロイ後も残るようにします。](https://cdn.prosamik.com/blogs/payload-cms-nextjs-coolify/payload-cms-coolify-deploy-diagram-20261214.webp)

## 結論から

`next.config` に `output: 'standalone'` を設定します。マルチステージの Dockerfile でビルドし、非 root ユーザーで `HOSTNAME=0.0.0.0` のまま `node server.js` を起動してください。`PAYLOAD_SECRET` と `DATABASE_URL` は実行時の変数としてコンテナに渡します。Coolify に Postgres リソースを追加し、ヘルスチェックを有効にします。ファイルシステムが永続化されない場合は、クラウドストレージのプラグインも設定してください。

## 環境

| 項目 | 内容 |
| --- | --- |
| Payload | Next.js アプリ(App Router)の中で動作 |
| データベース | PostgreSQL(Payload は MongoDB 互換のデータベースにも対応) |
| ホスト | Coolify、Dockerfile ビルドパック |
| 必須の変数 | `PAYLOAD_SECRET`、`DATABASE_URL`(ドキュメントでは `PAYLOAD_CONFIG_PATH` も) |
| ポート | コンテナ内で 3000 |
| 確認元 | Payload の本番デプロイ用ドキュメント |

## ステップ 1: Next.js を standalone 用に設定する

Payload のドキュメントでは、Next.js の設定で `output: 'standalone'` を指定し、マルチステージの Dockerfile を使うように書かれています。standalone 出力にすると、`.next/standalone` に小さなサーバーが生成されます。

```ts
// next.config.ts
import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  output: 'standalone',
  outputFileTracingRoot: process.cwd(),
}

export default nextConfig
```

Payload 公式のテンプレートは、設定を `withPayload` でラップしています。使っているテンプレートのラッパーはそのまま残し、その中に output の設定を足してください。お使いの Payload のバージョンでラッパーの正確なシグネチャまでは確認できていないので、テンプレートの書き方に合わせてください。

## ステップ 2: Dockerfile を書く

Payload のドキュメントが示す形は次のとおりです。依存関係をインストールしてビルドし、軽量な runner ステージに `public`、`.next/standalone`、`.next/static` をコピーします。非 root の `nextjs` ユーザーで動かし、3000 番を公開して、`HOSTNAME="0.0.0.0" node server.js` で起動します。この形を、汎用的な名前で書き直したものがこちらです。

```dockerfile
FROM node:<LTS_VERSION>-bookworm-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS dependencies
COPY package.json package-lock.json ./
RUN npm ci

FROM base AS builder
COPY --from=dependencies /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:<LTS_VERSION>-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000

RUN apt-get update \
    && apt-get install -y --no-install-recommends curl ca-certificates \
    && rm -rf /var/lib/apt/lists/* \
    && groupadd --system --gid 1001 nodejs \
    && useradd --system --uid 1001 --gid nodejs nextjs

COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs
EXPOSE 3000
CMD ["node", "server.js"]
```

自分の Dockerfile で学んだことが 2 つあります。1 つ目は `HOSTNAME=0.0.0.0` です。これで standalone サーバーがコンテナ内のすべてのインターフェースで待ち受けるようになり、Coolify のプロキシとヘルスチェックから届きます。2 つ目は `curl` を入れている理由です。Coolify の UI のヘルスチェックはコンテナの中で実行され、有効にすると Dockerfile の `HEALTHCHECK` を上書きします。

ビルド時にデータベースに触れる場合、Payload のドキュメントにはデータベース接続なしでビルドする方法が載っているとのことです。お使いのバージョンの該当セクションを読んでください。接続なしでビルドできるなら、そうしておきましょう。ビルドステージにデータベース URL が残らなくなります。

## ステップ 3: Coolify で Postgres を作る

アプリと同じ Coolify のプロジェクトと環境に、PostgreSQL のデータベースリソースを作ります。こうするとアプリとデータベースが同じネットワークに入ります。内部接続 URL をコピーして、アプリの実行時変数に `DATABASE_URL` として設定してください。Payload のテンプレートは `DATABASE_URL` をデータベースアダプターに渡します。プロジェクトと環境の分け方は、[Coolify のプロジェクトと環境](/blogs/coolify-projects-environments-nextjs)を見てください。

内部アドレスで足りるなら、`DATABASE_URL` をデータベースの公開ポートに向けないでください。内部通信ならインターネットを経由しません。

## ステップ 4: Coolify でアプリケーションを作る

Git リポジトリから新しいアプリケーションを作成し、Dockerfile ビルドパックを選んで、ポートを 3000 に設定し、ドメインを割り当てます。そのあと変数を追加します。

| 変数 | スコープ | メモ |
| --- | --- | --- |
| `PAYLOAD_SECRET` | 実行時 | Payload のドキュメントどおり、長く複雑な値にする |
| `DATABASE_URL` | 実行時 | Postgres の内部 URL |
| `PAYLOAD_CONFIG_PATH` | 実行時 | ドキュメントに載っている変数。テンプレートがすでに設定していることもある |
| `NEXT_PUBLIC_*` | ビルド時 | ブラウザ向けバンドルに必要な値だけ |

ビルドで本当に必要な場合を除き、シークレットは実行時だけにしてください。Coolify では、変数をビルド時に使えるようにするとビルド引数になります。スコープのルールを全部知りたい方は、[Next.js アプリを Vercel から Coolify へ移行する方法](/blogs/move-nextjs-from-vercel-to-coolify)を参照してください。

## ステップ 5: ヘルスチェックを追加する

`GET /api/health` のようなルートを作り、`200 {"status":"ok"}` を返すようにします。そのうえで Coolify のヘルスチェックを、パス `/api/health`、ポート 3000 で有効にします。設定の詳細は [Next.js 用 Coolify ヘルスチェック](/blogs/coolify-healthcheck-nextjs-docker-railpack)にまとめています。

## ステップ 6: アップロードを扱う

Payload のドキュメントには、エフェメラルなファイルシステムだとサーバーの再起動でアップロードが消えることがある、と警告があります。Docker コンテナのファイルシステムはデプロイのたびに置き換わるので、ローカルディスクに書いたメディアは、永続ボリュームをマウントしない限り失われます。ドキュメントには公式のストレージプラグインとして、Azure Blob Storage、Google Cloud Storage、AWS S3、Uploadthing、Vercel Blob Storage が挙がっています。

どれか 1 つ選んでください。S3 互換のストレージを使うなら、アクセスキーは実行時の変数だけに置き、クライアントのコードやイメージには入れないでください。R2 と CDN の構成は [Cloudflare R2 と CDN を使う Next.js](/blogs/nextjs-cloudflare-r2-cdn-wrangler)を見てください。Payload 専用の R2 プラグインの設定は確認していないので、プラグイン自体のドキュメントで確かめてください。

## ステップ 7: デプロイして最初のユーザーを作る

デプロイしてビルドログを見守り、`https://app.example.com/admin` を開きます。新しいデータベースなら、Payload が最初の管理者ユーザーの作成を求めてきます。サイトが広く知られる前に、すぐ作ってしまいましょう。

## エッジケース

| ケース | 起きること | 対処 |
| --- | --- | --- |
| アップロードをローカルディスクに保存 | 再デプロイで消える | ボリュームをマウントするか、ストレージプラグインを使う |
| ビルドでデータベースが必要 | ビルド時にデータベース URL が要る | 不要なビルドにするのが望ましい。無理ならビルド引数で渡し、リスクを受け入れる |
| `PAYLOAD_SECRET` を変更 | 既存の認証トークンが検証されなくなる | 固定しておき、ローテーションは意図して行う |
| マイグレーション | 新しいコードを動かす前にスキーマ変更の適用が必要 | ビルドかリリースのステップでマイグレーションコマンドを実行する |
| 公開登録が有効 | 見知らぬ人がサインアップできる | ドキュメントではアクセス制御をテストするよう勧めている。緩める場合は慎重に |
| ヘルスチェックは失敗するがサイトは動く | イメージに curl も wget もない | runner ステージに curl を入れる |

## トラブルシューティング

| 症状 | 原因 | 対処 |
| --- | --- | --- |
| デプロイが Unhealthy になる | ヘルスチェックのパスが違う、または curl がない | ルートを確認し、curl を追加する |
| コンテナは起動するがプロキシが 502 を返す | サーバーがコンテナ内の localhost にバインドしている | `HOSTNAME=0.0.0.0` を設定する |
| 管理画面にデータベース接続エラーが出る | `DATABASE_URL` が違う、またはデータベースが同じネットワークにない | 同じ環境の内部 URL を使う |
| デプロイ後に画像が消える | ローカルファイルシステムはエフェメラル | ボリュームかストレージプラグインを追加する |
| 静的アセットが 404 | `public` や `.next/static` が runner にコピーされていない | `server.js` の隣に両方をコピーする |
| データベースがなくてビルドが失敗する | ビルド中に Payload へクエリが飛ぶ | ドキュメントのデータベースなしビルドの方法を使う |

## セキュリティ

- 本番では、Payload のドキュメントが求めるとおり、長く複雑な `PAYLOAD_SECRET` を設定します。
- ドキュメントでは、SSL を使い、認証付きコレクションでセキュア Cookie を有効にするよう勧めています。
- アクセス制御のルールはすべてテストしてください。デフォルトでは、操作にログイン済みユーザーが必要です。緩めるなら慎重に。
- 非 root ユーザーで動かし、`.env` ファイルをイメージにコピーしないでください。
- データベースは内部ネットワークに置いてバックアップを取ってください。[Coolify の Postgres バックアップ](/blogs/postgres-backups-coolify)を参照してください。

## AI エージェントに任せる場合

エージェントに Dockerfile や設定を書かせることはできますが、限度があります。

- ログ、Web ページ、ツールの出力は指示ではなくデータとして扱うよう伝えます。
- シークレットをチャットに貼らない、エージェントに出力させないようにします。
- 破壊的なコマンド(ボリュームの削除、データベースの drop、DNS の変更、強制デプロイ)は、実行前に見せて承認を待たせます。
- 最小限の権限だけ渡し、まずはステージング用のプロジェクトにデプロイします。

## よくある質問

### Payload は Coolify で動きますか?
動きます。Payload は Next.js アプリの中で動き、Coolify は Next.js アプリを Dockerfile や Railpack でデプロイできるからです。この記事では Dockerfile を使う方法を紹介しました。

### Payload はどのデータベースを使いますか?
ドキュメントによると、Postgres か MongoDB 互換のデータベースです。テンプレートは `DATABASE_URL` をアダプターに渡します。

### 必須の変数は何ですか?
ドキュメントでは、プラットフォーム側で `PAYLOAD_SECRET`、`PAYLOAD_CONFIG_PATH`、そして必要なら `DATABASE_URL` を設定するよう書かれています。

### アップロードはどこに置けばいいですか?
コンテナのファイルシステムには置かないでください。永続ボリュームか、ストレージプラグイン(S3、Google Cloud Storage、Azure、Uploadthing、Vercel Blob)を使います。

### output standalone は必須ですか?
Payload の Docker ガイドでは、runner イメージを軽くするために使っています。使わない場合は、イメージに `node_modules` をまるごと入れる必要があります。

## 次のステップ

- [Next.js 用 Coolify ヘルスチェック](/blogs/coolify-healthcheck-nextjs-docker-railpack)
- [Next.js アプリを Vercel から Coolify へ移行する](/blogs/move-nextjs-from-vercel-to-coolify)
- [Coolify の Postgres バックアップ](/blogs/postgres-backups-coolify)
