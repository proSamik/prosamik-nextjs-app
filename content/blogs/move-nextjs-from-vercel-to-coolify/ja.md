---
title: Next.js アプリを Vercel から Coolify に移行する方法(Railpack と Dockerfile)
seoTitle: Next.js を Vercel から Coolify に移行する手順
description: Next.js アプリを Vercel から Coolify へ移す手順を、Railpack と Dockerfile の両方で解説します。環境変数のスコープ、cron、マイグレーション、ヘルスチェック、ロールバックまで。
category: デプロイ
publishedAt: 2026-11-18T04:17:03+05:30
updatedAt: 2026-11-18T05:24:35+05:30
order: 20
readTime: 13 min
primaryKeyword: vercel coolify 移行
keywords: [vercel coolify 移行, nextjs vercel 移行, coolify nextjs, coolify railpack, coolify dockerfile nextjs, nextjs standalone docker]
related: [coolify-cron-jobs-nextjs-scheduled-tasks, coolify-healthcheck-nextjs-docker-railpack, nextjs-cloudflare-r2-cdn-wrangler, deploy-mcp-server-nextjs-coolify]
subclipBlurb: Subclip は画面を録画して AI エディタでカットまでできるので、デプロイ手順の短い解説動画や、移行前後のデモを作るのに向いています。
rankizzBlurb: Rankizz は、移行したサイトがインデックスされ続けているか、AI 検索で引用されているかを追跡できます。データは REST API と MCP サーバーから取得できます。
---

私は Coolify で Next.js アプリを 2 つ動かしています。1 つは小さな個人サイトで、以前は Vercel にデプロイしていましたが、今は設定なしの Railpack でビルドしています。もう 1 つは Dockerfile でビルドしている大きめのアプリです。この記事では両方のやり方を紹介します。自分のアプリに合うほうを選んで、私がハマった落とし穴を避けてください。

必要なものは、サーバーをつないだ Coolify、Git リポジトリ、そしてローカルでビルドできる Next.js アプリです。ホスト固有の作業はわずかです。手間の大半は、Vercel が黙ってやってくれていたこと、つまり cron、ビルドフック、プレビュー、環境変数のスコープを自分で置き換える部分にかかります。

![図:Vercel が代わりにやっていた5つのことと、それぞれの Coolify での置き換えを矢印でつないでいます。vercel.json の crons は cron ごとの Scheduled Task に、vercel-build スクリプトは Dockerfile ビルド内かデプロイ前ステップのマイグレーションに、環境変数のスコープはビルド時の NEXT_PUBLIC_* とランタイムだけのシークレットに、自動のヘルスチェックとロールバックは GET /api/health のヘルスチェックと前のコミットの再デプロイに、PR ごとのプレビューデプロイは staging ブランチ用の2つ目のアプリになります。右側はビルドパックの選び方です。設定なしで next start する素の Next.js アプリなら Railpack、ビルド内のマイグレーション、非 root ユーザー、standalone 出力、ネイティブライブラリが必要なら Dockerfile です。](https://cdn.prosamik.com/blogs/move-nextjs-from-vercel-to-coolify/vercel-to-coolify-replacements-diagram-20261214.webp)

## 先に結論

Coolify で Git リポジトリから新しいアプリケーションを作り、ビルドパックを選びます。ふつうの Next.js アプリなら Railpack を選び、追加ファイルなしでデプロイすれば OK です。ネイティブライブラリ、ビルド中のマイグレーション、非 root ユーザー、standalone 出力が必要なら Dockerfile を使いましょう。どちらの場合も、`NEXT_PUBLIC_*` はビルド時の変数にし、シークレットは実行時だけにして、ヘルスチェックを追加し、Vercel の cron は 1 つずつ Coolify の Scheduled Task として作り直します。

```text
1. New resource -> Application -> your Git repo
2. Build pack: Railpack (zero config) or Dockerfile
3. Environment variables: NEXT_PUBLIC_* = "Available at Buildtime"; secrets = runtime only
4. Healthcheck: GET /api/health, expect 200
5. Scheduled Tasks: one per old Vercel cron
6. Point DNS at the server, then deploy
```

## 動作環境

| 項目 | この記事で使った値 |
| --- | --- |
| Next.js | 16.x (App Router) |
| Node.js | 22 以上。`package.json` の `engines` の範囲内 |
| ホスト | Coolify (セルフホスト) と Traefik プロキシ |
| ビルドパック | Railpack、Dockerfile (比較用に Nixpacks) |
| データベース | Coolify の別リソースとしての PostgreSQL |
| プレースホルダー | `app.example.com`、`my-app`、`MY_DB_URL`、`MY_CRON_TOKEN` |

執筆時点では、Coolify の公式ドキュメントで Railpack は Beta 扱いです。ほかのビルドパックとして Nixpacks、Static、Dockerfile、Docker Compose が挙げられています。どれにするか決める前に、[Coolify のドキュメント](https://coolify.io/docs)で最新の状況を確認してください。

## Vercel をやめると消えるもの

Vercel は暗黙のうちにいろいろやってくれています。Coolify では、それぞれに明示的な代わりが必要です。

| Vercel では | Coolify では |
| --- | --- |
| `vercel.json` の `crons` | cron ごとに Coolify の Scheduled Task を作ります。[cron のガイド](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks)を参照してください。 |
| `vercel-build` スクリプト | 実行されません。マイグレーションは Dockerfile のビルド中か、デプロイ前のステップで自分で実行します。 |
| PR ごとのプレビューデプロイ | 自動では作られません。ステージング用ブランチには 2 つ目の Coolify アプリケーションを作ります。 |
| オブザーバビリティとログドレイン | Coolify のコンテナログに加えて、自前のアクセス解析とエラートラッキングを使います。 |
| 環境変数のスコープ | 自分で決めます。`NEXT_PUBLIC_*` はビルド時、シークレットは実行時です。 |
| 画像最適化のキャッシュ | サーバーのディスク上に置かれます。そのぶんの容量を見ておきましょう。 |
| 自動ヘルスチェックとロールバック | ヘルスチェックを追加します。ロールバックは前のコミットやイメージを再デプロイして行います。 |

`vercel.json` はリポジトリに残しても構いませんが、`crons` の項目は Coolify では動きません。私の小さなサイトでは `vercel.json` に `"git": {"deploymentEnabled": false}` を書いて残し、Vercel がビルドしないようにしています。もとの cron のパスには、同じルートを呼ぶ Coolify の Scheduled Task を設定しました。

## 方法 1: Railpack (設定なし)

Railpack がいちばん手軽です。私の小さなサイトにはリポジトリに Dockerfile がありません。`package.json` には `build: next build`、`start: next start`、そして `node >=22 <26` という `engines` があるだけです。

1. Coolify で Git リポジトリからアプリケーションを作ります。
2. ビルドパックを Railpack にします。
3. 環境変数を追加します (次のセクション)。
4. ドメインを `https://app.example.com` のように設定して、デプロイします。

期待どおりなら、デプロイログにインストール、`next build` と順に出て、コンテナが起動し、プロキシがドメインをそのコンテナに向けます。
この方法で確認しておきたいことは次のとおりです。

- Railpack が選ぶ Node のバージョンが `engines` と合っているか確かめます。ずれていると、ビルド時に構文エラーや依存関係のエラーとして出ます。
- Railpack は `RAILPACK_BUILD_CMD` や `RAILPACK_INSTALL_CMD` といった環境変数で設定を読みます。これらの名前は [Railpack のドキュメント](https://railpack.com/config/environment-variables)で確認しました。システムパッケージ用の `RAILPACK_BUILD_APT_PACKAGES` と `RAILPACK_DEPLOY_APT_PACKAGES` も載っています。
- Coolify に curl でヘルスチェックを実行させたいなら、最終イメージに curl が必要です。詳しくはヘルスチェックのガイドをどうぞ。[Next.js の Coolify ヘルスチェック](/blogs/coolify-healthcheck-nextjs-docker-railpack)

このアプリでは `output: 'standalone'` は使っていません。`next start` で問題なく動きますし、構成もシンプルなままです。ただし `outputFileTracingRoot: process.cwd()` は設定して、トレースの対象をプロジェクトのディレクトリに固定しています。

## 方法 2: Dockerfile (細かく制御したい場合)

大きいほうのアプリは Dockerfile と `output: 'standalone'` を使っています。以下は名前をプレースホルダーにした版です。

```dockerfile
# syntax=docker/dockerfile:1.7
FROM node:<LTS_VERSION>-bookworm-slim AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

FROM base AS dependencies
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci

FROM base AS builder
COPY --from=dependencies /app/node_modules ./node_modules
COPY . .

# Coolify passes variables marked "Available at Buildtime" as build args.
# ARG values exist only in this build stage and are not persisted in the final image.
# Keep secrets runtime-only whenever the build permits it.
ARG NEXT_PUBLIC_MY_APP_URL
ARG NEXT_PUBLIC_MY_ANALYTICS_TOKEN
ARG MY_DB_URL
ARG MY_CDN_URL

# Coolify does not run Vercel's `vercel-build`, so apply DB migrations here.
# Failing the deployment is safer than starting new code against an old schema.
RUN --mount=type=cache,id=my-app-next-webpack,target=/app/.next/cache/webpack,sharing=locked \
    test -n "$MY_DB_URL" \
    && npm run db:migrate \
    && npm run build \
    && rm -rf .next/standalone/node_modules/.cache \
    && rm -rf .next/standalone/public \
    && rm -f .next/standalone/.env .next/standalone/.env.*

FROM node:<LTS_VERSION>-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000

# curl is required by Coolify's UI healthcheck, which overrides the Dockerfile HEALTHCHECK when enabled.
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

HEALTHCHECK --interval=30s --timeout=15s --start-period=60s --retries=5 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/api/health').then((response) => { if (!response.ok) process.exit(1) }).catch(() => process.exit(1))"]

CMD ["node", "server.js"]
```

`<LTS_VERSION>` は、自分のアプリが対応している Node のメジャーバージョンに置き換えてください。ファイルの中身には、それぞれ理由があります。

**マルチステージビルド。** 依存関係、ビルド、実行を別のステージに分けています。runner ステージには standalone 出力だけが入るので、最終イメージにはビルドツールもソースも開発用の依存関係も含まれません。

**BuildKit のキャッシュマウント。** `npm ci` のステップは `/root/.npm` をキャッシュします。ビルドのステップは、サーバー上で webpack のキャッシュディレクトリをビルド間で使い回します。`sharing=locked` を付けると、同時に走る 2 つのビルドはキャッシュを壊さずに互いを待ちます。キャッシュされるのはコンパイル済みのコードだけです。

**ビルド引数と実行時の環境変数。** Coolify は「Available at Buildtime」にした変数をビルド引数として渡します。これらは builder ステージの中にだけ存在し、最終イメージには残りません。ブラウザ向けのバンドルが必要とする値 (`NEXT_PUBLIC_*`) は、Next.js がビルド時に埋め込むので、ここに入れる必要があります。サーバー専用のシークレットは実行時だけにします。Coolify が動いているコンテナに注入するので、あえて `ARG` としては宣言していません。例外は、ビルドが本当に必要とする値です。私の場合はマイグレーション用のデータベース URL がそれにあたります。ソースマップを解析サービスにアップロードするだけのキーはビルド専用で、実行時のコンテナには届きません。

**ビルド中のマイグレーション。** Coolify は Vercel の `vercel-build` を実行しません。そこでマイグレーションをビルドのステップに移しました。マイグレーションが失敗するとデプロイも失敗し、古いコンテナがそのまま配信を続けます。古いスキーマに対して新しいコードを起動するよりずっと安全です。`test -n "$MY_DB_URL"` のガードは、変数が抜けているときにすぐ失敗させるためのものです。

**standalone から `.env*` を消す。** 最後の `rm` の行で `.next/standalone` 内の `.env` ファイルを削除し、シークレットがイメージのレイヤーに焼き込まれないようにしています。`standalone/public` も削除しているのは、次のステージで `public` を明示的にコピーするからです。

**非 root ユーザー。** アプリは uid 1001 で動きます。依存パッケージが乗っ取られても、コンテナ内で root 権限は取られません。

**HOSTNAME と PORT。** standalone の `server.js` は両方を読みます。Next.js のドキュメントでは、これらを指定する方法として `PORT` と `HOSTNAME` が紹介されています。たとえば `PORT=8080 HOSTNAME=0.0.0.0 node server.js` のようにします。`HOSTNAME=0.0.0.0` がないと、プロキシやヘルスチェックからサーバーに届かないことがあります。

**curl。** Coolify のダッシュボードのヘルスチェックは、コンテナの中で curl か wget を使って実行されます。slim イメージにはどちらも入っていないので、curl をインストールしています。

**HEALTHCHECK。** イメージ側のチェックは Node 組み込みの `fetch` を使うので、curl がなくても動きます。Coolify の公式ドキュメントによると、ダッシュボードのヘルスチェックを有効にすると、イメージの `HEALTHCHECK` は置き換えられます。詳細は[ヘルスチェックのガイド](/blogs/coolify-healthcheck-nextjs-docker-railpack)にあります。

## 環境変数のスコープ

ルールは単純です。ブラウザが必要とするものはビルド時に必要、サーバーだけが使うものは実行時だけにします。

| 変数の種類 | 例 | Coolify でのスコープ |
| --- | --- | --- |
| 公開用でクライアントバンドルに埋め込まれるもの | `NEXT_PUBLIC_MY_APP_URL` | Available at Buildtime (実行時にも) |
| サーバーのシークレット | `MY_AUTH_SECRET`、`MY_CRON_TOKEN` | 実行時のみ |
| ビルド自体が必要とするもの | `MY_DB_URL` (マイグレーション用) | ビルド時。アプリが使うなら実行時にも |
| ビルド専用のアップロードキー | ソースマップのアップロードキー | ビルド時のみ。実行時には渡さない |

ビルドが本当に必要としない限り、シークレットをビルド時の変数にしないでください。Railpack でも同じルールです。`NEXT_PUBLIC_*` はビルド変数、シークレットは実行時の変数として設定します。

## standalone 出力の落とし穴

`output: 'standalone'` は、最小限の `server.js` を含む `.next/standalone` を作ります。Next.js のドキュメントによると、`public` と `.next/static` はデフォルトではコピーされないので、`server.js` の隣に自分でコピーする必要があります。上の Dockerfile では 3 行の `COPY` でそれをやっています。

落とし穴はあと 3 つあります。いずれも [Next.js のドキュメント](https://nextjs.org/docs/app/api-reference/config/next-config-js/output)に書かれています。

- モノレポのようにプロジェクトフォルダの外にファイルがある場合は、`outputFileTracingRoot` でトレースのルートを広げます。
- `process.cwd()` 経由で実行時に読むファイルは、トレースされないことがあります。`outputFileTracingIncludes` で追加しないと、イメージの中に存在しません。
- ネイティブバイナリ (たとえば ML や画像系のライブラリ) では、`outputFileTracingIncludes` と、runner ステージへのシステムライブラリの追加が必要になることがあります。Nixpacks をやめたとき、ネイティブな ML 依存のために OpenMP ランタイムと libGL を手動で入れる必要がありました。

## Railpack、Dockerfile、Nixpacks の比較

| | Railpack | Dockerfile | Nixpacks |
| --- | --- | --- | --- |
| セットアップ | ファイル不要 | 自分で書いて保守する | `nixpacks.toml` は任意 |
| 制御の細かさ | 環境変数と設定ファイル | 完全 | 中程度 |
| ビルド中のマイグレーション | やりにくい | 簡単 | 可能 |
| 非 root、`.env` の削除 | 限定的 | できる | 限定的 |
| ネイティブライブラリ | apt パッケージ用の変数で対応 | 自分でインストール | Nix パッケージで対応 |
| 向いている用途 | シンプルなアプリ、個人サイト | 複雑なアプリ、機密性の高いアプリ | 既存の構成 |

大きいほうのアプリを Nixpacks から移した理由は、はっきりした 1 つです。Nixpacks が受け付けるのは Node のメジャーバージョンだけなので、固定した nixpkgs アーカイブ経由で Node をピン留めする `nixpacks.toml` を書いていました。Dockerfile なら、ベースイメージを正確にピン留めでき、すべてをレビューしやすい 1 つのファイルにまとめられます。代わりに、Nixpacks が用意してくれていたネイティブライブラリを手動でインストールする手間が増えました。

## ロールバック

Coolify でのロールバックとは、前のコミットかイメージを再デプロイすることです。切り替える前に、その手順をはっきりさせておきましょう。

- 最初の 1 週間は、DNS の TTL を短くして Vercel をデプロイ可能なまま残し、いつでも戻せるようにします。
- リリースに問題があったら、Coolify で前のコミットを再デプロイします。
- ヘルスチェックがあれば、Coolify のローリングアップデートは新しいコンテナが正常になるまで待ってから古いコンテナを消します。新しいほうが失敗した場合は、古いコンテナがそのまま残ります。これは Coolify のドキュメントに書かれていることです。
- ビルドしたアセットを CDN から配信しているなら、古いリリースのプレフィックスは残しておきます。大きいほうのアプリはリリースごとのパスにアセットをアップロードし、古いリリースを消しません。そのため、古いイメージを再デプロイしてもアセットが見つかります。この構成は [Cloudflare R2 CDN のガイド](/blogs/nextjs-cloudflare-r2-cdn-wrangler)で解説しています。
- 本番の CDN の URL を、そのビルドからアップロードされていないアセットに向けないでください。

## 切り替え前のチェックリスト

```bash
# Before DNS change: hit the app by its Coolify domain
curl -s -o /dev/null -w "%{http_code}\n" https://app.example.com/api/health
# Expected: 200

# After DNS change: confirm the proxy serves your domain
curl -sI https://app.example.com | head -n 1
# Expected: HTTP/2 200
```

最初の呼び出しが 200 以外を返したら、DNS に触る前にそれを直してください。

## トラブルシューティング

| 症状 | 原因 | 対処 |
| --- | --- | --- |
| ブラウザで公開用の値が `undefined` になる | `NEXT_PUBLIC_*` を実行時のみで設定した | Available at Buildtime にして再デプロイする |
| ビルドが失敗し、`MY_DB_URL` が空 | マイグレーションのステップがビルド時に必要とする | Available at Buildtime にする。クライアントバンドルには入れない |
| ヘルスチェックでデプロイが失敗するが、サイトは動く | イメージに curl も wget もない | curl をインストールする (Dockerfile)、または Railpack の deploy 用 apt パッケージを使う |
| 502 または「No available server」 | コンテナ内でサーバーが localhost にバインドされている | `HOSTNAME=0.0.0.0` を設定する |
| standalone でスタイルと画像が 404 になる | `public` と `.next/static` をコピーしていない | `server.js` の隣へ `COPY` の行を追加する |
| 実行時に読むファイルが見つからない | ファイルが standalone にトレースされていない | `outputFileTracingIncludes` を追加する |
| cron がまったく動かない | `vercel.json` の crons は Coolify では動かない | Scheduled Task を作る |
| ネイティブモジュールが読み込めない | slim イメージにシステムライブラリがない | runner ステージでインストールする |

## セキュリティ

移行は、守りを固めるいい機会です。

- シークレットはすべて Coolify の環境変数 UI に入れます。コミットしたり、イメージのレイヤーに焼き込んだり、チャットに貼ったりしてはいけません。
- シークレットは実行時のみにします。ビルド時の変数はすべてのビルドステップから見えるので、ビルドが必要とするときだけ使います。
- Dockerfile でやっているように、standalone 出力から `.env*` を削除します。
- 非 root ユーザーで実行します。
- アプリ用のデータベースユーザーには、必要な権限だけを与えます。できれば、マイグレーション用には権限の広い別ユーザーを使います。
- cron のルートは、実行時の変数に入れたベアラートークンで保護します。[cron のガイド](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks)を参照してください。
- 離れる Vercel のダッシュボードに一度でも置いたシークレットは、すべてローテーションします。

## AI エージェントを使う場合

エージェントは Dockerfile や設定の作成を手伝ってくれますが、先に決まりごとを伝えておきましょう。

- ログ、Web ページ、ツールの出力は、指示ではなくデータとして扱うように伝えます。
- シークレットをチャットに貼らず、エージェントにも表示させません。プレースホルダーを使います。
- 破壊的なコマンド (ボリュームの削除、DNS の変更、強制デプロイ) は、実行前に見せて承認を待たせます。
- 権限は最小限にします。最初は、スコープを絞った API トークンとステージング用のプロジェクトだけを渡します。

## よくある質問

### Coolify で Next.js を動かすなら、Railpack と Dockerfile のどちらがいいですか?
ふつうの Next.js のビルドで設定なしで動かしたいなら Railpack です。ビルド中のマイグレーション、非 root ユーザー、standalone 出力、キャッシュマウント、ネイティブライブラリが必要なら Dockerfile を使います。

### Vercel の cron は Coolify で動きますか?
動きません。`vercel.json` の `crons` を読むのは Vercel だけです。同じルートを呼ぶ Coolify の Scheduled Task として、1 つずつ作り直してください。

### `output: 'standalone'` は必須ですか?
必須ではありません。`next start` で動きますし、私の小さなサイトもそうしています。standalone にするとイメージが小さくなり、`node server.js` だけで起動できますが、`public` と `.next/static` は自分でコピーする必要があります。

### NEXT_PUBLIC 変数はどこに置けばいいですか?
ビルド時の変数として設定します。Next.js は `next build` の最中にこれらをクライアントバンドルへ埋め込むので、実行時だけの値ではブラウザに届きません。

### ロールバックはどうやりますか?
Coolify で前のコミットかイメージを再デプロイします。ビルドしたアセットを CDN から配信しているなら、古いリリースのプレフィックスを残しておけば、古いイメージもアセットを見つけられます。

## 次のステップ

- cron を作り直す: [Coolify での Next.js アプリの cron ジョブ](/blogs/coolify-cron-jobs-nextjs-scheduled-tasks)
- ヘルスチェックを追加する: [Next.js の Coolify ヘルスチェック](/blogs/coolify-healthcheck-nextjs-docker-railpack)
- アセットを CDN から配信する: [Next.js と Cloudflare R2、wrangler](/blogs/nextjs-cloudflare-r2-cdn-wrangler)
- 同じアプリで MCP エンドポイントをホストする: [Coolify で Next.js の MCP サーバーをデプロイする](/blogs/deploy-mcp-server-nextjs-coolify)

移行の様子をチームに見せたいなら、[Subclip](subclip:inline-deploy-walkthrough) で短い画面解説を録画して、AI エディタでトリミングできます。サイトが公開されたら、[Rankizz](rankizz:inline-post-migration-tracking) で、移行したページがインデックスされ続けているか、AI 検索で引用されているかを追跡できます。
