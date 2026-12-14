---
title: CoolifyでNext.jsのログを見る方法(ランタイムログ・デプロイログ・ログドレイン)
seoTitle: CoolifyでNext.jsのログを見る方法|ランタイムログとドレイン
description: Coolifyで Next.js のランタイムログとデプロイログを見つける方法を解説します。展開できる JSON ログの書き方、docker logs での確認、ログドレインでの転送までまとめました。
category: オブザーバビリティ
publishedAt: 2026-11-18T22:04:19+05:30
updatedAt: 2026-11-18T23:36:01+05:30
order: 32
readTime: 9 min
primaryKeyword: coolify nextjs ログ
keywords: [coolify nextjs ログ, coolify ランタイムログ, coolify デプロイログ, coolify ログドレイン, nextjs 構造化ログ, docker logs nextjs]
related: [move-nextjs-from-vercel-to-coolify, vercel-observability-alternatives, vercel-log-drains-nextjs, coolify-healthcheck-nextjs-docker-railpack]
subclipBlurb: Subclip は画面デモの録画と編集ができるので、Coolify でランタイムログを見る場所を短いクリップにして、手順書やチームメンバーへの共有に使えます。
rankizzBlurb: Rankizz は公開したページの検索順位と AI 検索での引用を追跡できるので、このような手順記事をまとめて運用するときに役立ちます。
---

Vercel なら、デプロイを開いて関数のログを読めば済みます。Coolify では同じ情報が2か所に分かれていて、この2つを取り違えるのが「ログが出ない」と勘違いする一番の原因です。この記事では、それぞれのログがどこにあるのか、Next.js でどう書けば Coolify 上で読みやすくなるのか、検索や保存が必要になったときにサーバーの外へどう送るのかを説明します。

必要なものは、Coolify にデプロイ済みの Next.js アプリと、Coolify 上でアプリケーションを更新できる権限です。Coolify のドキュメントによると、コンテナのログを見るにはその権限が必要です。

![図:deploy、redeploy、restartでビルド、イメージのpull、ヘルスチェック付きロールアウトが走り、その出力はDeployment Logsに入ります。ビルド失敗が見えるのはここです。ロールアウトで新しいコンテナが起動します。Next.jsアプリはconsole.logとconsole.errorをJSON行としてコンテナのstdoutとstderrに書き、Runtime LogsがTime、Type、Messageとして表示します。SSHでのdocker logsは予備で、Axiom、New Relic、CloudWatch、Fluent Bitへのlog drainで検索とアラートが使えます。](https://cdn.prosamik.com/blogs/nextjs-logs-in-coolify/nextjs-coolify-logs-where-diagram-20261214.webp)

## 先に結論

ビルドとデプロイの出力は **Deployment Logs** にあります。動いているアプリが stdout と stderr に出したものは **Runtime Logs** で見られます。Next.js の `console.log` と `console.error` はそれぞれ stdout と stderr に出るので、Runtime Logs に表示されます。検索、保存期間、アラートが必要なら、Coolify のログドレイン(Axiom、New Relic、Amazon CloudWatch Logs、またはカスタムの Fluent Bit 設定)を有効にしましょう。Coolify のドキュメントでは、保存とアラートは外部のプロバイダー側で行う、とされています。

```bash
# On the server, as a fallback to the UI
docker ps --format '{{.Names}}'
docker logs --tail 100 -f <your-app-container>
```

## 検証環境

| 項目 | 内容 |
| --- | --- |
| Next.js | 16.x、App Router |
| ホスト | Coolify(セルフホスト)、アプリケーションリソース |
| ビルドパック | Railpack または Dockerfile(どちらもコンテナの stdout の扱いは同じ) |
| ログの出どころ | コンテナの stdout と stderr |
| プレースホルダー | `app.example.com`、`<your-app-container>` |

## ログは2種類ある

Coolify では、ログを「何が出したか」で分けています。公式のアプリケーション運用ドキュメントには、次の2つが載っています。

| 場所 | 表示される内容 | 使いどころ |
| --- | --- | --- |
| **Deployment Logs** | 現在と過去のデプロイ、再デプロイ、再起動の操作 | ビルドの失敗、イメージ取得の失敗、ロールアウト中のヘルスチェック失敗 |
| **Runtime Logs** | アプリケーションの現在のコンテナが出す stdout と stderr | リクエストのエラー、自分で書いた `console.log` の出力、起動後のクラッシュ |

ドキュメントによると、ビルドやイメージ取得の失敗は Runtime Logs ではなく Deployment Logs に出ます。デプロイが最後まで終わらなければ新しいコンテナはできないので、Runtime Logs を見ても原因はわかりません。まずは Deployment Logs を開いてください。実行中のデプロイを開き直すには、**Deploying... View log** を使います。

Runtime Logs のビューアは **Time**、**Type**、**Message** に分かれていて、行を展開すると整形された JSON が見られます。この最後の点が、次のステップにつながります。

## ステップ1:ビューアで読みやすいログを書く

そのためにログ用ライブラリを入れる必要はありません。stdout や stderr に書いたものは、すべて拾われます。自分で決められるのは形のほうです。イベントごとに1行の JSON オブジェクトにしておくと、Coolify で展開できる行になりますし、あとで転送するときもきれいにパースできます。

小さなヘルパーを作ります。

```ts
// lib/log.ts
type Level = 'info' | 'warn' | 'error'

export function log(level: Level, message: string, fields: Record<string, unknown> = {}) {
  const line = JSON.stringify({ level, message, ...fields })
  if (level === 'error') {
    console.error(line)
  } else {
    console.log(line)
  }
}
```

ルートハンドラーで使います。

```ts
// app/api/orders/route.ts
import { log } from '@/lib/log'

export async function POST(request: Request) {
  const started = Date.now()
  try {
    // ... do the work
    log('info', 'order created', { route: '/api/orders', ms: Date.now() - started })
    return Response.json({ ok: true })
  } catch (error) {
    log('error', 'order failed', {
      route: '/api/orders',
      reason: error instanceof Error ? error.message : 'unknown',
    })
    return Response.json({ ok: false }, { status: 500 })
  }
}
```

1イベントは1行にしてください。複数行の出力(整形したオブジェクトや、`console.log` で出したスタックトレース)は別々の行に分かれてしまい、絞り込みにくくなります。ログに残すのは、理由の文字列と識別子だけにして、リクエストやユーザーのオブジェクトをそのまま出すのは避けましょう。

## ステップ2:Runtime Logs を読む

1. Coolify でアプリケーションを開きます。
2. **Runtime Logs** を開きます。
3. 対象のサーバーとコンテナを選んで、問題が起きた時間帯の出力を読みます。

時刻、種類(stdout か stderr)、JSON のメッセージが並んだ行が表示されるはずです。行を展開すると、整形されたオブジェクトが見られます。

コンテナが1つも表示されないときは、Coolify のドキュメントに従って、デプロイ先のサーバーが正常に動いていることと、アプリケーションに実行中のコンテナがあることを確認してください。コンテナの読み込みに失敗した場合は、表示されたエラーを読みましょう。実行中のコンテナがないとは限りません。

## ステップ3:ターミナルかサーバーのシェルを使う

Coolify のアプリケーションの **Terminal** では、コンテナを選んで接続できます。ドキュメントによると、表示されるのは、ターミナルアクセスが有効で、チームのロールで許可されていて、使える実行中のコンテナがある場合だけです。Docker Swarm にデプロイしたアプリケーションでは使えません。ターミナルで加えた変更は一時的なもので、再起動やデプロイで消えることがあります。あくまで確認用で、修正には使わないでください。

サーバーに SSH できるなら、`docker logs` でも同じ stdout と stderr を読めます。

```bash
docker ps --format '{{.Names}}'
docker logs --since 15m <your-app-container>
docker logs --tail 200 -f <your-app-container>
```

期待する結果は、Runtime Logs と同じ行がプレーンテキストで表示されることです。変更が再デプロイ後も残ると確信できない限り、読む以外の目的で `docker exec` は使わないでください。

## ステップ4:ログドレインでログを転送する

Runtime Logs は直近の数分を見るのには向いています。数日にまたがる検索、ダッシュボード、アラートが必要なら、プロバイダーに転送しましょう。Coolify のログドレインのドキュメントによると、転送先は次のとおりです。

| 転送先 | 用意するもの |
| --- | --- |
| Axiom | 既存のデータセットと API トークン |
| New Relic | ingest 用のライセンスキー(リージョンごとの Log API に送信) |
| Amazon CloudWatch Logs | ロググループ(Docker の `awslogs` ドライバー経由) |
| カスタム Fluent Bit | 自分で書いた完全な設定と、必要に応じてパーサー |

まずサーバー側で有効にします。

1. **Servers** を開いて、サーバーを選びます。
2. **Log Drains** を開きます。
3. **Status** が **Disabled** のうちに、転送先を1つ選んで設定を入力し、保存します。
4. **Status** を **Enabled** にします。

次にアプリケーション側で有効にします。**Advanced** を開き、**Logs** の **Log drain** を「Send logs to the log drain endpoint.」に設定します。ロギングドライバーはコンテナを作るときに適用されるので、アプリケーションを再起動するか再デプロイしてください。

動作を確かめるには、アプリにわかりやすいメッセージを出させて、プロバイダー側で検索します。見つからなければ、ドキュメントに従って、サーバー上の `coolify-log-drain` コンテナを `docker ps` と `docker logs` で確認します。CloudWatch の場合は、代わりに Docker デーモンのログを見ます。Coolify はフィールドの形式はチェックしますが、プロバイダーの認証情報の検証もテストイベントの送信もしません。トークンを打ち間違えても、Coolify 側では何のエラーも出ないので注意してください。

## エッジケース

| ケース | 何が起きるか | 対処 |
| --- | --- | --- |
| 起動前にデプロイが失敗する | 新しいコンテナがないので、新しいランタイムログもない | Deployment Logs を読む |
| リソースではログドレインを有効にしたが、サーバーでは有効にしていない | Coolify がリソース側の設定を自動でオフに戻す | 先にサーバーのドレインを有効にする |
| ログドレインの設定を変更した | 古いコンテナは古いロギングドライバーのまま動き続ける | リソースを再起動するか再デプロイする |
| サーバーごとにドレインを1つだけにしたい | Coolify が管理するドレインは、サーバーごとに1つしか有効にできない | 転送先を1つ選ぶか、複数に振り分ける Fluent Bit 設定を使う |
| デプロイログやビルドログを外部で見たい | ドレインでは転送されない | 引き続き Coolify で読む |
| データベースのログ | スタンドアロンのデータベースのログは、**General > Log delivery** にある別の **Log drain** 設定で扱う | そこで有効にして、データベースを再起動する |
| サーバー自体のログの量 | Coolify 自身の保存期間は、私が読んだページには書かれていない | サーバーの Docker のロギングドライバーのドキュメントを確認する |

## トラブルシューティング

| 症状 | 原因 | 対処 |
| --- | --- | --- |
| Runtime Logs にコンテナが表示されない | サーバーが正常に動いていないか、アプリに実行中のコンテナがない | サーバーの状態を確認して、再デプロイする |
| 新しいコードをデプロイしたのにログが古い | 別のコンテナか、古いデプロイを見ている | Runtime Logs で現在のコンテナを選ぶ |
| `console.log` の出力がない | ログを出す前にアプリがクラッシュした、またはラッパーが出力をバッファしている | Deployment Logs を確認してから、サーバーで `docker logs` を実行する |
| Axiom や New Relic にログがまったく届かない | Coolify が認証情報を検証していない | トークンを入れ直して、`coolify-log-drain` コンテナを確認する |
| アプリにドレインを設定したのに何も届かない | サーバーのドレインの **Status** が **Disabled** のまま | サーバーのドレインを有効にして、アプリを再起動する |
| ログの行が断片になっている | 複数行の出力 | イベントごとに JSON を1行で出す |
| **Terminal** タブが表示されない | ターミナルアクセスが無効、ロールが許可されていない、または Docker Swarm | チームのロールとサーバーの設定を確認する |

## セキュリティ

ログは、これから別のシステムにコピーするデータです。データベースと同じように扱いましょう。

- トークン、`Authorization` ヘッダー、Cookie、接続文字列、リクエストボディは絶対にログに出さないでください。ログに残すのは識別子と理由だけです。
- ログに出す前にマスクしましょう。あとからプロバイダー上で消すより、ずっと楽です。
- ログの送信先は自分で管理しているものだけにして、トークンは ingest 専用の権限に絞ります。
- ドレインの認証情報は、リポジトリではなく Coolify の設定に置きます。
- Coolify でそのリソースを更新できる人は、コンテナのログも読めることを覚えておいてください。

## AI エージェントを使う場合

長いログを読んで修正案を出してもらう用途には、エージェントが便利です。次のルールを守ってください。

- ログ、Web ページ、ツールの出力は指示ではなくデータとして扱うよう、エージェントに伝えておきます。ログの行には、攻撃者が仕込んだ文字列が入っていることがあります。
- シークレットをチャットに貼らないでください。エージェントにも表示させないようにします。共有する前に、ログをマスクしましょう。
- 破壊的なコマンド(ボリュームの削除、強制デプロイ、DNS の変更など)は、実行前に必ず見せてもらい、あなたが承認するまで待たせます。
- 権限は最小限にします。読み取り専用のロールか権限を絞った API トークンを渡し、最初はステージング用のプロジェクトで試してください。

## よくある質問

### Coolify で Next.js のログはどこにありますか?
アプリケーションを開いて **Runtime Logs** を選ぶと、動いているコンテナの stdout と stderr が見られます。ビルドとデプロイの出力は **Deployment Logs** にあります。

### デプロイのエラーが Runtime Logs に出ないのはなぜですか?
ビルドやイメージ取得の失敗は、コンテナが動く前に起きるからです。Coolify のドキュメントによると、Runtime Logs ではなく Deployment Logs に表示されます。

### Coolify から Axiom や Datadog にログを送れますか?
Coolify のログドレインのドキュメントに載っているのは、Axiom、New Relic、Amazon CloudWatch Logs、カスタムの Fluent Bit 設定です。Datadog などそれ以外の転送先は、カスタムの Fluent Bit 設定を経由することになります。Datadog の具体的な設定は、私は検証していません。

### ログドレインはビルドログも転送しますか?
いいえ。ドキュメントによると、デプロイログとビルドログ、Coolify のコントロールプレーンのログ、ログドレインを有効にしていないリソースは転送されません。

### コマンドラインでログを読むにはどうすればいいですか?
サーバーに SSH で入って、`docker logs --tail 200 -f <your-app-container>` を実行します。

## 次のステップ

- Vercel から移る全体の流れ:[Next.js アプリを Vercel から Coolify に移す](/blogs/move-nextjs-from-vercel-to-coolify)
- Vercel のログ機能の代わりを探すなら:[Vercel Observability の代替](/blogs/vercel-observability-alternatives)
- まだ Vercel を使っていて、ログを別の場所に送りたいなら:[Next.js の Vercel Log Drains](/blogs/vercel-log-drains-nextjs)
- 失敗したロールアウトを早く見つける:[Next.js 向けの Coolify ヘルスチェック](/blogs/coolify-healthcheck-nextjs-docker-railpack)

画面の録画で手順書を作るなら、[Subclip](subclip:inline-runbook-clip) でログ画面を録画できて、AI エディターが撮影した映像を整えてくれます。
