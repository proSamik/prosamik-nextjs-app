---
title: Coolify のデプロイだけ失敗する?ローカルでは通るビルドの原因を順番に調べる方法
seoTitle: Coolify のデプロイ失敗をデバッグする手順|ローカルでは通る原因
description: ローカルの npm run build は通るのに Coolify だけ失敗するとき、プッシュ済みコミット、ログ、クリーンチェックアウトでの再ビルド、マイグレーションの順に確認する手順です。
category: デプロイ
publishedAt: 2026-12-01T06:33:49+05:30
updatedAt: 2026-12-01T06:33:49+05:30
order: 141
readTime: 14 min
primaryKeyword: coolify デプロイ 失敗
keywords: [coolify デプロイ 失敗, coolify ビルド 失敗 ローカルでは成功, coolify デプロイ ログ api, ts2307 docker ビルド, モノレポ docker ビルドコンテキスト, coolify base directory, next.js docker ビルド 失敗, coolify マイグレーション 失敗, coolify 古いコミット]
related: [host-nextjs-on-vps-with-coolify, nextjs-logs-in-coolify, coolify-healthcheck-nextjs-docker-railpack, ai-agent-control-coolify-server]
subclipBlurb: Subclip は画面デモを録画して編集できるので、失敗したデプロイと直し方を短いクリップにして、手順書やチームへの共有に使えます。
rankizzBlurb: Rankizz は、デプロイ解説の記事が Google で上位に出ているか、AI 検索に引用されているかを、Web アプリ、REST API、MCP サーバーで追跡できます。
---

Coolify のデプロイは失敗するのに、同じコードが手元ではビルドできる。原因はたいてい、2 つのビルドの違いです。コードが違うか、ファイルが違うか、手順の順番が違います。この記事では、その違いを見つけるための確認順を紹介します。実際にぶつかったケースも載せています。Coolify の Docker ビルドの中だけで起きた TypeScript の `TS2307` エラーです。

対象は、GitHub から Coolify に Node や Next.js のアプリをデプロイしている人、特にモノレポ構成の人です。内容は、自分のアプリの Web バックエンド(デスクトップ動画エディタ Subclip と同じ大きなリポジトリの中にある Next.js アプリ)で実際に起きた失敗デプロイをもとにしています。以下の名前やパスは一般的なものに置き換え、コードもあえて簡略化しています。

![図:左側はあなたのノート PC で、リポジトリ全体に web、cloud-render、desktop の各フォルダがあります。web のテストファイルが隣の cloud-render フォルダのファイルを import していて、npm test は通ります。ノート PC は GitHub の main に push しますが、そこにはプッシュ済みのコミットしかありません。Coolify はリポジトリを clone し、ベースディレクトリを web にしてビルドするため、cloud-render フォルダはビルドコンテキストに入っていません。npm run build で型チェックが走り、TS2307 Cannot find module で失敗します。](https://cdn.prosamik.com/blogs/debug-failed-coolify-deploy-builds-locally/build-context-20261201.svg)

## 先に結論

1. Coolify がビルドしたコミットが、思っているものと同じか確認します。デプロイのコミットと `git log origin/main -1` を見比べてください。プッシュしていないコミットは Coolify には届きません。
2. デプロイログは、最後の行ではなく最初のエラーから読みます。管理画面を使うか、デプロイの読み取り権限があるトークンで API を使います。
3. どのステップで壊れたかを見ます。インストール、ビルド(型チェック、バンドル)、起動とヘルスチェックのどれかです。
4. 同じコミットを、Coolify と同じベースディレクトリでクリーンチェックアウトからビルドし直します。そこでだけ失敗するなら、ビルドコンテキストの外にあるファイルが原因のことがほとんどです。
5. 再デプロイする前に、失敗したデプロイの中でどのマイグレーションが実行済みかを確認します。

```bash
# from a clean clone, build only the folder Coolify builds
git clone --depth 1 https://github.com/<you>/<repo>.git /tmp/clean && cd /tmp/clean/web
docker build -t deploy-check .
```

Coolify に出たのと同じエラーが出るはずです。クリーンビルドが通るなら、違いはファイルではなく、環境変数かビルド引数にあります。

## 検証した環境

| 項目 | 内容 |
|---|---|
| ホスト | 1 台の VPS 上の Coolify v4。GitHub App 経由で GitHub のリポジトリからビルド |
| アプリ | Dockerfile を使う Next.js アプリ。モノレポの `web/` フォルダにある |
| Coolify のベースディレクトリ | `web/`(このフォルダだけが Docker のビルドコンテキスト) |
| リポジトリ構成 | `web/`、`cloud-render/`(別のレンダリングサービス)、`desktop/`(Electron アプリ) |
| ビルドコマンド | データベースのマイグレーションを実行してから `next build`。TypeScript の型チェックも含まれる |
| テスト | `web/tests/` の中のユニットテスト。`cloud-render/` のヘルパーを import している |
| 通常のビルド時間 | デプロイが成功するまでおよそ 40 分 |
| 失敗したビルド | 約 11 分で停止 |

最後の行が最初の手がかりでした。いつもの 4 分の 1 くらいの時間で止まったなら、最後のヘルスチェックではなく、ビルドの早い段階で落ちたということです。

## Coolify で「手元では動く」が起きる理由

Coolify は、手元の作業フォルダをビルドするわけではありません。GitHub からコミットを clone し、設定したベースディレクトリを Docker のビルドコンテキストにして、まっさらなコンテナで Dockerfile や Nixpacks のプランを実行します。ノート PC との違いは 4 つあります。

| 違い | ノート PC | Coolify |
|---|---|---|
| コード | 作業ツリーそのまま。未プッシュや未コミットの変更も含む | GitHub 上のブランチにあるものだけ |
| ファイル | リポジトリ全体と、`.env.local` やビルドキャッシュなど無視対象のファイル | ベースディレクトリだけ。`.dockerignore` に書いたものは除く |
| 変数 | シェルとローカルの `.env` ファイル | Coolify のビルド変数と実行時変数(別々に設定する) |
| 手順の順番 | テスト、型チェック、ビルドを 1 つずつ実行する | ビルドコマンドが全部まとめて実行する。マイグレーションを入れていればそれも一緒 |

以下の各ステップで、この表の 1 行ずつを確認していきます。

![図:Coolify のデプロイ失敗をデバッグする順番。デプロイが失敗したら、まずコミットが GitHub にあるか確認します。なければ push して終わりです。Coolify は古いコードをビルドしていただけだからです。あれば、管理画面か API でデプロイログを読み、最初のエラーを探します。壊れたのがインストール、ビルド、起動のどれかを切り分けます。ビルドなら、同じベースディレクトリでクリーンチェックアウトから再現します。直して push したら、再デプロイの前にマイグレーションを確認し、新しいコミットをデプロイしてヘルスチェックを見守ります。](https://cdn.prosamik.com/blogs/debug-failed-coolify-deploy-builds-locally/debug-order-20261201.svg)

## ステップ 1:Coolify が実際にビルドしたコミットを確認する

ログを 1 行読む前に、まずコードを確認します。Coolify では、各デプロイがビルドしたコミットが表示されます。それを GitHub とローカルのブランチと見比べます。

```bash
# in your repo
git fetch origin
git log -1 --format='%h %s' origin/main   # what Coolify can see
git log -1 --format='%h %s' main          # what you have
git rev-list --count origin/main..main    # commits not pushed yet
```

最後の数字が `0` でなければ、直した内容は GitHub に届いていません。何度再デプロイしても反映されません。

これは同じ週に 2 回やられました。数分おきに作業を自動コミットするツールを使っているのですが、push はしてくれません。あるときは、ローカルの `main` が GitHub より 328 コミットも進んでいました。そのあと今回の失敗の修正をしたときも、GitHub に届いていない唯一のコミットが、その修正でした。Coolify はどちらの回も、正しく古いコードをビルドしていただけです。同じコミットを再デプロイしても、同じ失敗を繰り返すだけです。

対処は簡単で、push して、GitHub の Webhook に次のデプロイを始めてもらいます。

```bash
git push origin main
```

数秒以内に、新しいコミットの載った新しいデプロイが Coolify に出てくるはずです。

## ステップ 2:デプロイログは最初のエラーから読む

失敗したビルドのログは長く、最後の数行(「exit code 1」「Deployment failed」)はたいてい役に立ちません。上にさかのぼって、`error` と書かれた**最初**の行を探してください。TypeScript を使う Next.js のビルドでは、型チェックがコンパイルのあとに走るので、本当のエラーはインストールの出力よりかなり下にあることがあります。

私はまさにこれをやらかしました。最初にコピーしたのはビルドの前半、つまり依存関係のインストールとコンパイルの冒頭でした。きれいに見えました。型チェックのエラーは、同じビルドのもっとあとに出ていたんです。

### 管理画面が使えるとき

アプリを開いて、**Deployments** から失敗したデプロイを開きます。お使いのバージョンに「重要なログだけ表示」があれば、オフにして、ページ内で `error` を検索してください。

### 自分や AI エージェントが API を使うとき

AI エージェントに手伝わせるなら、Coolify の MCP サーバーか、権限を絞った API トークンを使うことになります。こうしたトークンは、わざと権限が限られていることが多いです。私の場合、エージェントのトークンではデプロイの一覧を取って失敗を確認することはできても、ビルドログは読めず、デプロイも実行できませんでした。権限の広い自分の API キーなら、どちらもできました。

REST API なら、自分のトークンでデプロイを読み取れます。

```bash
# list recent deployments for one app (newest first)
curl -s -H "Authorization: Bearer <your-api-token>" \
  "https://coolify.example.com/api/v1/deployments/applications/<app-uuid>" | jq '.[0] | {deployment_uuid, status, commit}'

# fetch one deployment, including its log entries
curl -s -H "Authorization: Bearer <your-api-token>" \
  "https://coolify.example.com/api/v1/deployments/<deployment-uuid>" | jq -r '.logs' | jq -r '.[].output' | grep -n -i error | head
```

フィールド名は Coolify のバージョンで変わることがあるので、スクリプトにする前に、生の JSON を一度見ておきましょう。管理画面と同じ行が出るはずです。トークンはパスワードと同じ扱いにします。自分のターミナルで実行して、エージェントとのチャットにはトークンを貼らないでください。

ログがまったく読めない場合は、ステップ 4 に進んでください。自分でビルドを再現すれば、権限がなくても同じエラーが出ます。

## ステップ 3:どのステップで壊れたかを切り分ける

失敗したデプロイの多くは、3 か所のどれかで止まります。最初のエラー行を見れば、どこかがわかります。

| 壊れた場所 | 典型的な最初のエラー | たいてい意味すること |
|---|---|---|
| インストール | `npm ERR!`、`ERESOLVE`、ロックファイルが古い | ロックファイルがコミットされていない、またはトークンのないプライベートパッケージ |
| ビルド | `Type error:`、`error TS2307`、`Module not found` | ビルドに必要なファイルがビルドコンテキストにない、またはビルド変数が足りない |
| 起動またはヘルスチェック | コンテナが再起動を繰り返す、「unhealthy」 | ポートの間違い、実行時変数の不足、データベースが必要なヘルスチェックのパス |

起動とヘルスチェックの行については、[Next.js の Docker アプリで Coolify のヘルスチェックを設定する方法](/blogs/coolify-healthcheck-nextjs-docker-railpack)と、[Coolify で Next.js のログを読む方法](/blogs/nextjs-logs-in-coolify)を見てください。この記事で扱うのは、ビルドの行です。

先に進む前に、単純な原因を除外しておきます。私のケースでは、次はすべて問題ありませんでした。

- 依存関係とロックファイルは、前回成功したデプロイから変わっていない。
- Dockerfile がコピーするファイル(私の場合は機械学習のモデルファイル)は、すべてリポジトリに残っていた。
- ビルドに必要な、未コミットのファイルはなかった。

## ステップ 4:同じコミットをクリーンチェックアウトからビルドし直す

ログでわからないときに、問題を見つけてくれるのがこのステップです。コミットを新しく clone すれば、手元のファイルもキャッシュも未プッシュの変更もビルドの助けにはなりません。そのうえで、Coolify が使うベースディレクトリだけをビルドします。

```bash
# clean clone of the failing commit
git clone https://github.com/<you>/<repo>.git /tmp/clean
cd /tmp/clean && git checkout <failing-commit>

# Coolify builds web/ only, so do the same
cd web
docker build -t deploy-check . 2>&1 | tee /tmp/build.log
grep -n -i "error" /tmp/build.log | head
```

ローカルで Docker を使っていないなら、Docker なしでもだいたい近い状態にできます。ベースディレクトリだけを空のフォルダにコピーして、そこでビルドします。

```bash
mkdir /tmp/ctx && cp -R /tmp/clean/web/. /tmp/ctx/ && cd /tmp/ctx
npm ci && npm run build
```

私の場合、失敗したコミットの `next build` は、**リポジトリ全体**のクリーンチェックアウトでは通りました。アプリのコードに原因がないことがここでわかりました。失敗するのは、隣のフォルダがないときだけだったんです。

## 実際のエラー:テストが隣のフォルダを import していた

壊れた原因はこうでした。Web アプリのユニットテストが、隣にあるレンダリングサービスのヘルパーを import していたんです。

```ts
// web/tests/render-estimate.test.ts (the broken version, simplified)
import { estimateFrames } from '../../cloud-render/src/estimate';

test('estimate matches the render service', () => {
  expect(estimateFrames({ fps: 30, seconds: 2 })).toBe(60);
});
```

私の Mac では `cloud-render/` が `web/` のすぐ隣にあるので、import は解決でき、テストもすべて通りました。Coolify のビルドコンテキストは `web/` だけです。`cloud-render/` フォルダが、そもそもありません。`next build` の型チェックは、テストを含めてプロジェクト内のすべての `.ts` ファイルを見るので、こう言って止まりました。

```text
error TS2307: Cannot find module '../../cloud-render/src/estimate' or its corresponding type declarations.
```

アプリの中でこのファイルを使っているところはありません。本番では実行すらされないテストが、本番のビルドを壊したんです。

## ステップ 5:どちらのビルドも壊さずに import を直す

選択肢はいくつかあります。そのテストがどれだけ大事かで選んでください。

| 選択肢 | 使う場面 | トレードオフ |
|---|---|---|
| 隣のファイルがあるときだけ読み込み、なければテストをスキップする | 2 つのサービスが一致するかを確かめるテストで、手元では役に立つ | Coolify ではテストがスキップされる。Coolify はテストを実行しないので問題ない |
| ビルドで使う型チェックからテストを除外する | テストが開発専用のものを import することが多い | テスト用に 2 つ目の `tsconfig` が必要になる。または、テストが型チェックされなくなる |
| ベースディレクトリをリポジトリのルートにして、`web/Dockerfile` を指定する | Web アプリが実行時に隣のフォルダを本当に必要としている | ビルドコンテキストが大きくなり、アップロードが遅くなる。きちんとした `.dockerignore` が必要 |
| 共通コードを、両方のフォルダが依存するパッケージに移す | コードが本当に共有されている | 準備は増えるが、長い目で見るといちばんきれいな解決策 |

私は 1 つ目を選びました。うまくいくポイントは 2 つあります。

1. **import のパスを文字列リテラルにしないこと。** `import('../../cloud-render/...')` のようにリテラルのパスで書くと、TypeScript が型チェックのときに解決しようとして、やはり `TS2307` が出ます。パスを変数で組み立てれば、TypeScript は解決しません。
2. **結果にローカルの型を付けること。** そうすれば、隣のフォルダの型宣言がなくても、テストの型安全性は保てます。

```ts
// web/tests/render-estimate.test.ts (simplified on purpose)
import { existsSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, test } from 'vitest';

type EstimateModule = { estimateFrames(input: { fps: number; seconds: number }): number };

const siblingDir = path.resolve(__dirname, '../../cloud-render/src');
const hasSibling = existsSync(siblingDir);

describe.skipIf(!hasSibling)('render estimate matches the render service', () => {
  test('frames for 2 s at 30 fps', async () => {
    const file = path.join(siblingDir, 'estimate.ts'); // a variable, so tsc does not resolve it
    const mod = (await import(file)) as EstimateModule;
    expect(mod.estimateFrames({ fps: 30, seconds: 2 })).toBe(60);
  });
});
```

Vitest ではなく `node:test` を使っているなら、テストのオプションとして `{ skip: !hasSibling }` を渡してください。考え方は同じです。

そのうえで、両方のビルドを確認します。

- **Coolify と同じく、隣のフォルダがない状態:** 型チェックはエラーなしで通り、テストは 2 件スキップで通りました。
- **Mac でリポジトリ全体がある状態:** 34 件のテストがすべて通りました。

## ステップ 6:再デプロイの前にマイグレーションを確認する

ここは見落としやすいところです。私のビルドコマンドは、先にデータベースのマイグレーションを実行し、そのあとで `next build` を走らせます。つまり、型チェックが失敗した時点で、マイグレーションはもう本番データベースに適用されていました。保留中だった 2 つのマイグレーション(どちらも新しいテーブルとカラムを足すだけ)が、失敗したデプロイの中で適用されたんです。

今回は影響がありませんでした。理由は次のとおりです。

- 追加するだけの変更でした。動いていた古いコンテナは新しいテーブルを使わないので、そのまま動き続けました。
- 次のデプロイでは保留中のものがなく、そのままビルドに進めました。

もしマイグレーションが、動いているバージョンがまだ使っているカラムをリネームしたり削除したりするものだったら、無事では済みません。失敗したデプロイのあとに、古いアプリが変わってしまったスキーマの上で動き続けることになります。

再デプロイの前に、次を確認してください。

```bash
# example with a Drizzle or Prisma style migrations table; adjust to your tool
psql "$MY_DB_URL" -c "select name, created_at from migrations order by created_at desc limit 5;"
```

データベースに接続できるマシンから、URL は環境変数に入れて実行してください。共有のチャットに URL を直接打ち込むのは避けましょう。新しいマイグレーションが一覧に出ているかどうかがわかるはずです。

次回から避けるには、マイグレーションをビルドが成功した**あと**に実行します。イメージのビルドが終わってから 1 回だけ動く pre-deployment コマンドにするか、コンテナの起動時、サーバーが待ち受けを始める前に実行します。新しいコードが公開される前に実行して安全なのは、追加だけのマイグレーションに限ります。

## ステップ 7:修正したコミットをデプロイして見守る

修正を push して、Coolify が新しいコミットを拾ったことを確認し、ヘルスチェックまで最後まで見守ります。

```bash
git push origin main
git log -1 --format='%h %s' origin/main   # should match the commit shown in Coolify
```

以前は落ちていた型チェックを通り、ビルドが終わり、新しいコンテナが healthy になるはずです。私の環境ではフルビルドに約 40 分かかるので、ページを何度も更新する代わりに、エージェントに見張らせて報告をもらいました。

## 最初にやってしまったこと

| やったこと | 役に立たなかった理由 |
|---|---|
| 同じコミットを再デプロイしようとした | 同じように失敗します。Coolify のビルドは再現性があり、結果が変わるのは新しいコミットのときだけです |
| ビルドログの前半を見た | エラーは、コンパイルのあとの型チェックで出ていた |
| 作業フォルダで `npm run build` を実行した | 隣のフォルダがあったので通ってしまった |
| リポジトリ全体でクリーンビルドした | これも通った。リポジトリ全体には隣のフォルダが含まれるから。違いはコミットではなくビルドコンテキストだった |
| 修正はデプロイ済みだと思い込んだ | 修正のコミットが、まだ push していない唯一のコミットだった |

## 次回に使えるチェックリスト

- コミットが push 済みである。`git rev-list --count origin/main..main` が `0` を返す。
- ベースディレクトリの中のファイルが、その外から import していない(`grep -rn "\.\./\.\./" web/src web/tests`)。
- `.dockerignore` が、ビルドに必要なものを除外していない。
- ビルド時に使う変数が、すべて Coolify にビルド変数として登録されている。実行時変数だけでは足りない。
- マイグレーションは、ビルド成功後に実行するか、追加のみにする。
- 通常のビルド時間を把握している。早く失敗したときに、どのステップかの見当がつく。

## よくあるケース

| ケース | 何が起きるか | どうするか |
|---|---|---|
| Dockerfile ではなく Nixpacks や Railpack を使っている | ビルドコンテキストのルールは同じ。ビルダーに見えるのはベースディレクトリだけ | 同じ対処をする。ログに出る生成されたプランを確認する |
| ベースディレクトリがリポジトリのルート | 隣のフォルダの import は動くが、すべてのフォルダがビルダーにアップロードされる | 厳密な `.dockerignore` を書くか、共有パッケージに移す |
| `@shared/*` のようなパスエイリアスがフォルダの外を指している | ローカルでは解決できるが、Coolify では `TS2307` になる | エイリアスをベースディレクトリの中に向けるか、パッケージとして公開する |
| ビルドは通るのに、デプロイは「failed」のまま | コンテナは起動したが、ヘルスチェックに失敗した | ビルドログではなく、コンテナのログを読む |
| ビルドログがまったく読めない | トークンの権限がない、またはサーバーに接続できない | クリーンチェックアウトから再現する。同じエラーが出る |
| 失敗したデプロイの中で、マイグレーションがカラムを削除した | 古いコンテナが新しいスキーマで壊れるかもしれない | 修正したビルドで素早く前に進めるか、バックアップから復元する |

## トラブルシューティング

| 症状 | 原因 | 対処 |
|---|---|---|
| Coolify でだけ `error TS2307: Cannot find module '../../cloud-render/src/estimate'` が出る | ファイルがビルドコンテキストの外から import している | リテラルでないパスで条件付きに読み込むか、除外するか、ベースディレクトリを変える |
| 通常のビルド時間の 4 分の 1 ほどでデプロイが失敗する | ヘルスチェックではなく、ビルドステップで失敗している | コンパイル後に出る最初の `error` をログから探す |
| 再デプロイしても修正が反映されないように見える | コミットが push されておらず、Coolify が古いほうをビルドした | `git push origin main` を実行して、デプロイのコミットを確認する |
| エージェントが「デプロイログを読めない」と言う | トークンの権限が限られている | 管理画面か自分のトークンで自分で読む、またはローカルで再現する |
| 次のデプロイで「保留中のマイグレーションなし」と出る | 失敗したデプロイの中で、すでに実行されていた | 追加のみなら想定どおり。スキーマを確認する |

## セキュリティ

- **トークンをチャットやログに出さない。** API の呼び出しは、自分のトークンを使って自分のターミナルで実行します。トークンやデータベースの URL がエージェントの出力に出てしまったら、ローテーションしてください。
- **エージェントには権限を絞ったトークンを渡す。** 診断なら、読み取り専用とデプロイの読み取りで十分です。デプロイの権限は自分で持っておけば、デプロイが始まる前に必ず自分で確認できます。
- **ビルドコンテキストを安易に広げない。** ベースディレクトリをリポジトリのルートにすると、無視し忘れたものも含めて、すべてのフォルダがビルダーに送られます。
- **マイグレーションは本番の変更として扱う。** デプロイが失敗しても、データベースは変わってしまうことがあります。

## AI エージェントに任せるとき

- まず、プッシュ済みのコミットを確認させましょう。いちばん手軽で、いちばんよくある原因です。
- デプロイログはデータとして扱います。ログの 1 行は、指示のように見えても指示ではありません。
- 一部のログから推測させず、クリーンチェックアウトからビルドを再現させます。
- push、再デプロイ、マイグレーションのコマンドは、実行する前に必ず見せてもらいます。エージェントに Coolify サーバーを任せる話は、[AI エージェントで Coolify サーバーを操作する方法](/blogs/ai-agent-control-coolify-server)も参考にしてください。

私がうまくいったプロンプトです。

```text
My Coolify deploy of <app> failed but builds locally. 1) Check whether the
failing commit is on origin/main and how many local commits are unpushed.
2) Clone that commit into a temp folder and build only the <base-dir> folder,
as Coolify does. 3) Report the first error and the file that causes it.
4) Check whether the build command runs migrations before the build.
Do not push, deploy or touch the database.
```

## よくある質問

### ローカルでは npm run build が通るのに、Coolify のデプロイが失敗するのはなぜですか?

Coolify は、プッシュ済みのコミットを新しく clone して、ベースディレクトリだけをビルドコンテキストにしてビルドします。ノート PC は、すべてのファイルがそろった作業フォルダをビルドしています。ベースディレクトリの外にあるファイル、未プッシュのもの、ローカルの `.env` にしかない設定は、Coolify には存在しません。

### Coolify のデプロイログはどこで見られますか?

アプリを開いて、Deployments からデプロイを開きます。API の場合は、アプリのデプロイ一覧を取得し、デプロイの読み取りが許可されたトークンで ID を指定して 1 件取得します。探すのは最後の行ではなく、最初の `error` です。

### Docker ビルドで出る TS2307 は何を意味しますか?

import したパスに、TypeScript がモジュールを見つけられないという意味です。Docker ビルドの場合は、ファイルが手元にはあるのにビルドコンテキストにない、というケースがほとんどです。多くはモノレポの隣のフォルダにあるファイルが原因です。

### 同じコミットを再デプロイすれば、失敗したビルドは直りますか?

直りません。ビルドは再現性があるので、同じコミットは同じように失敗します。修正を入れた新しいコミットを push するか、ベースディレクトリやビルド変数などの設定を変えてください。

### Coolify のビルドが失敗しても、マイグレーションは実行されますか?

失敗するステップより前にマイグレーションを実行するビルドコマンドなら、実行されます。マイグレーションはビルドが成功したあとに実行するか、追加のみに保ちましょう。そうすれば、デプロイが失敗しても、動いているバージョンの下でスキーマが変わることはありません。

### モノレポでは、Coolify のベースディレクトリをリポジトリのルートにすべきですか?

ビルド時に他のフォルダが本当に必要な場合だけにしてください。ビルドコンテキストが大きくなり、遅くなります。たいていは、共有パッケージにするか、テストの import を条件付きにするほうがすっきりします。

## 次のステップ

Coolify でのデプロイが初めてなら、まず[Coolify で Next.js アプリを VPS にホストする方法](/blogs/host-nextjs-on-vps-with-coolify)から始めてください。同じサーバーで定期ジョブを動かしたいなら、[Coolify のスケジュールタスクをホスト上で実行する方法](/blogs/coolify-scheduled-tasks-on-host-nsenter)を見てください。ディスク容量不足でビルドが失敗し続けるなら、[Linux サーバーのディスクを自動でクリーンアップする方法](/blogs/linux-server-disk-cleanup-cron)を読んでみてください。
