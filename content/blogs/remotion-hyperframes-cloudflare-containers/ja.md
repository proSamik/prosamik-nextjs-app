---
title: RemotionとHyperFramesの動画をCloudflare Containersでレンダリングする方法(Remotion Lambdaの代替)
seoTitle: Remotion動画をCloudflare Containersでレンダリングする方法
description: RemotionとHyperFramesの動画コードをCloudflare Containersで書き出す構成を解説します。Worker、ジョブごとのDurable Object、Chromiumのチャンク描画、ffmpegの結合、R2まで。
category: デプロイ
publishedAt: 2026-12-01T06:28:31+05:30
updatedAt: 2026-12-01T06:28:31+05:30
order: 130
readTime: 17 min
primaryKeyword: remotion cloudflare containers
keywords: [remotion cloudflare containers, remotion lambda 代替, hyperframes クラウドレンダリング, remotion cloudflare レンダリング, durable objects 動画レンダリング, 動画 分散レンダリング, ffmpeg concat 再エンコードなし, r2 署名付きURL, remotion サーバーサイドレンダリング docker]
related: [cloudflare-containers-vs-aws-lambda-video-rendering, self-healing-parallel-video-chunk-rendering, mobile-video-editor-rendering-native-webkit-cloud, nextjs-cloudflare-r2-cdn-wrangler]
subclipBlurb: Subclip は、素材映像、Remotion、HyperFrames のレイヤーを同じタイムラインに置けるデスクトップ用の動画エディターです。長いプロジェクトのクラウド書き出しに、この Cloudflare の構成を使っています。
rankizzBlurb: Rankizz は、このような詳しい構築ガイドが Google で上位に出ているか、AI 検索に引用されているかを追跡します。Web アプリ、REST API、MCP サーバーがあります。
---

RemotionとHyperFramesの動画コードは、AWS Lambdaではなく Cloudflare Containers でレンダリングできます。リクエストはWorkerが受け、作業の計画はジョブごとに1つのDurable Objectが立てます。コンテナのインスタンスが複数立ち上がり、それぞれがChromiumとffmpegでフレーム範囲を描画します。最後に1つのインスタンスが再エンコードなしでチャンクをつなぎ、完成したMP4はR2に置かれます。ユーザーは署名付きURLからダウンロードするので、転送料金(egress)はかかりません。

このガイドは、動画をコードで書いている人向けです。AIコーディングエージェントにRemotionやHyperFramesのスキルを使わせて作っている人も多いと思います。自分のコードを、自分のCloudflareアカウントでクラウドレンダリングしたい方が対象です。実際に作ったものをもとに書いています。デスクトップ用動画エディター Subclip のクラウドレンダラーとして設計して計測し、汎用版を公開リポジトリ [render-remotion-hyperframes-cloudflare](https://github.com/proSamik/render-remotion-hyperframes-cloudflare) にしました。以下の数値は、すべてそのリポジトリのREADMEか私自身の実行結果です。どちらかはその都度書きます。

ここのコードブロックは、あえて短く簡略化しています。動作確認済みの完全なコードはリポジトリにあります。

![図: アプリまたはCLIがCloudflare WorkerにPOST /rendersを送ります。Workerは共有シークレットを確認し、ジョブごとに1つのRenderJob Durable Objectを作ります。Durable Objectは1.5秒ごとにアラームを実行し、フレーム範囲のチャンクをコンテナインスタンス1〜Nに割り当てます。各インスタンスはChromiumとffmpegを動かし、最大3チャンクを同時に描画します。コンテナはSHA-256付きでチャンクをR2にアップロードします。結合用のインスタンスがR2からチャンクを取得し、ffmpeg concatと-c copyでつなぎ、final.mp4をR2にアップロードします。アプリは署名付きダウンロードURLでR2からファイルを受け取ります。](https://cdn.prosamik.com/blogs/remotion-hyperframes-cloudflare-containers/render-architecture-20261201.svg)

## 結論から

1. RemotionのバンドルかHyperFramesのプロジェクトを、Chromium、ffmpeg、オープンフォント入りのLinuxイメージに焼き込みます。イメージが受け取るのはコンポジション名と入力propsだけで、ユーザーのコードは受け取りません。
2. 手前にWorkerを置き、シークレットを確認して、各レンダリングをそれぞれ専用のDurable Objectに渡します(`idFromName(renderId)`)。
3. Durable Objectがコンテナに動画の長さとフレームレートを尋ね、動画を同じ長さのフレーム範囲に分けます。N個のインスタンスを起動して、アラームで1.5秒ごとに状況を確認します。
4. 各インスタンスは担当範囲をH.264のチャンクにレンダリングし(Remotionは`frameRange`付きの`renderMedia()`、HyperFramesは分散レンダラー)、SHA-256を付けてR2にアップロードします。
5. 1つのインスタンスがffmpegのストリームコピーでチャンクをつなぎ(Remotionの`combineChunks()`が代わりにやってくれます)、MP4をR2にアップロードします。Workerは署名付きダウンロードURLを返します。

```bash
# from a clone of the public repo
git clone https://github.com/proSamik/render-remotion-hyperframes-cloudflare
cd render-remotion-hyperframes-cloudflare && npm run setup
npm run local:remotion   # examples/remotion-only/out/local.mp4, no Cloudflare account needed
```

サンプルのコンポジションが入った `out/local.mp4` ができるはずです。このローカル実行はクラウドと同じコーディネーターのコードを使います。デプロイ前にコンポジションを確かめる、いちばん安い方法です。

## 検証した環境

| 項目 | 内容 |
| --- | --- |
| プラットフォーム | Cloudflare Workers Paid、Containers、Durable Objects、R2 |
| インスタンスタイプ | `standard-4`(4 vCPU、12 GiB メモリ、20 GB ディスク) |
| バージョン | Remotion 4.0.530、HyperFrames 0.9.103、wrangler 4.169.0 |
| 出力 | 1920x1080、30 fps、H.264 MP4 |
| テスト内容 | リポジトリの小さなサンプルと、1時間44分の混在プロジェクト(映像、HyperFrames、Remotion、3D) |
| ローカルのテスト機 | 私のMacと、同じDockerイメージを動かすLinux機 |
| 時期 | 2026年11月 |

## Remotion Lambdaを使わない理由

Remotion LambdaはRemotionが公式にメンテナンスしている道筋で、まず選ぶ先として良い選択肢です。それでも別の道を探したのには、3つ理由があります。

- **HyperFramesとRemotionを1か所で。** 私のエディターのタイムラインは両方を混ぜます。LambdaがレンダリングするのはRemotionです。HyperFramesには専用のLambdaとCloud Runのツールがあります。どちらも、あるいは1本の動画の中で両方を、1つのサービスでレンダリングしたかったのです。
- **ダウンロード。** S3はデータ転送(外向き)に料金がかかりますが、R2はかかりません。8 GBの完成動画なら、S3では1 GBあたり$0.09で1回のダウンロードにつき約$0.67、R2では$0です。
- **イメージを自分で決められる。** Cloudflareなら、ブラウザ、チャンクごとのGLバックエンド、フォント、ffmpegを自分で選べます。LambdaではRemotionにソフトウェアGL(`swangle`)が強制されるので、3Dシーンでは余計にコストがかかります。

トレードオフは確かにあります。比較記事で詳しく書いています。[動画レンダリングで比べる Cloudflare Containers と AWS Lambda](/blogs/cloudflare-containers-vs-aws-lambda-video-rendering)。要点だけ言うと、計算コストはほぼ同じで、起動はLambdaのほうが速く、Cloudflareではコーディネーターを自分で運用することになります。

## 全体の構成

構成は4つの部品で、それぞれ役割は1つです。

| 部品 | 役割 | 置き場所 |
| --- | --- | --- |
| Worker | シークレットの確認、`/renders`呼び出しのルーティング、ダウンロードURLの署名 | Cloudflareのエッジ |
| RenderJob Durable Object | レンダリング1回につき1つ。ジョブの状態を持ち、チャンクを計画し、インスタンスを起動して確認し、失敗を再キューに戻す | 1つのロケーション。ストレージはSQLite |
| コンテナのインスタンス | それぞれ小さなタスクサーバーを動かし、Chromiumとffmpegでチャンクをレンダリングしてからアップロードする | Cloudflare Containers |
| R2バケット | チャンク、完成したMP4、入力ファイル | R2 |

Lambdaとの大きな違いは、コーディネーターが状態を持つ本物のオブジェクトだという点です。Lambdaには関数どうしを調整する仕組みがないので、RemotionのLambda用コードはS3上のファイルとポーリングでそれを組み立てています。ここではジョブの状態が、確認対象のインスタンスのすぐそばにあるDurable Objectの中に入っています。

## ステップ1: フォント入りのレンダリング用イメージを作る

「自分のMacと見た目が違う」バグの大半は、コンテナイメージが原因です。コンテナにあるのはイメージがインストールしたフォントだけで、RemotionのDockerドキュメントにもはっきり書かれています。「フォントが1つもインストールされていないと、テキストはエラーなしで見えないまま描画される。」

オープンなフォントを基本セットとして入れ、デザインに必要なフォントはプロジェクトにファイルとして同梱します。

```dockerfile
# examples/remotion-only/Dockerfile (simplified on purpose)
FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends \
      ffmpeg dumb-init \
      fonts-liberation fonts-noto-core fonts-noto-color-emoji \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY bundle/ ./bundle/          # your Remotion bundle or HyperFrames project, baked in
COPY server/ ./server/          # the task server
ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "server/index.mjs"]
```

各フォントパッケージで入るものは次のとおりです。

| パッケージ | 入るもの |
| --- | --- |
| `fonts-liberation` | Arial、Times New Roman、Courier Newと同じ文字幅。`sans-serif`のテキストが同じ位置で折り返される |
| `fonts-noto-core` | 多くの文字体系向けのNoto SansとSerif |
| `fonts-noto-color-emoji` | 絵文字 |
| `fonts-noto-cjk`(任意、約90 MB) | 中国語、日本語、韓国語 |

Arial Black、Impact、SF Proのような商用フォントは、ライセンス上サーバーにコピーできません。私のエディターでも、まさにこの理由でキャプションの標準フォントをArial Blackから、オープンなGoogleのファミリーであるArchivo Blackに変えました。新しいプロジェクトは、デスクトップでもクラウドでも同じ見た目になります。

Remotionでは、フォントファイルを`public/`から読み込み、`delayRender()`と`continueRender()`で準備ができるまで最初のフレームを止めます。チャンクはそれぞれ別のブラウザで動くので、フォントはチャンクごとに読み込み直しです。HyperFramesでは、プロジェクト内で`@font-face`を使ってファイルを宣言します。

`dumb-init`も大事です。Cloudflareはインスタンスを止める前に`SIGTERM`を送ります。`dumb-init`がそれをNodeに渡すので、タスクサーバーはレンダリングのプロセスを終了させて、きれいに終われます。

イメージは小さく保ってください。リポジトリのRemotionイメージは圧縮して334 MBです。コールドスタートで遅くなる原因はイメージの取得時間です(数値はステップ6にあります)。

## ステップ2: Worker、Durable Object、コンテナを設定する

すべてを1つの`wrangler.jsonc`に書きます。名前は自分のものに置き換えてください。ここにあるのはプレースホルダーです。

```jsonc
// examples/remotion-only/wrangler.jsonc (simplified on purpose)
{
  "name": "my-render",
  "main": "src/worker.ts",
  "compatibility_date": "2026-11-01",
  "containers": [
    { "class_name": "RenderInstance", "image": "./Dockerfile", "instance_type": "standard-4" }
  ],
  "durable_objects": {
    "bindings": [
      { "name": "RENDER_JOB", "class_name": "RenderJob" },
      { "name": "RENDER_INSTANCE", "class_name": "RenderInstance" }
    ]
  },
  "migrations": [{ "tag": "v1", "new_sqlite_classes": ["RenderJob", "RenderInstance"] }],
  "r2_buckets": [{ "binding": "RENDERS", "bucket_name": "my-bucket" }],
  "vars": { "MAX_INSTANCES_PER_RENDER": "4" }
}
```

時間を取られた点が2つあります。

- リポジトリでは、`durable_object`スケジューリングポリシーを使うDurable Object Container APIを使っています。Cloudflareはこれをパブリックベータと呼んでいます。`@cloudflare/containers`の古い`Container`クラスは、2026年11月時点でCloudflareのドキュメント上、非推奨になっています。古いサンプルをコピーする前に、最新のドキュメントを確認してください。
- このAPIでは、カスタムのインスタンスサイズは`instance`の中に書きます。`ctx.container.start({ instance: { vcpu, memoryMib, diskMb } })`です。3つのフィールドをトップレベルに置くと、エラーも出ずに無視されます。インスタンスは`lite`(1/16 vCPU、256 MiB)で起動し、ハングしたようにしか見えません。

`MAX_INSTANCES_PER_RENDER`は、1回のレンダリングにかける費用の上限です。このサービスにはキューもレート制限もありません。自分以外がレンダリングを開始できるなら、手前に自分で上限を置いてください。

## ステップ3: Workerでリクエストを振り分ける

Workerは薄い玄関口です。Bearerシークレットを確認し、1回のレンダリングに関することはすべて、そのレンダリング専用のDurable Objectに送ります。

```ts
// src/worker.ts (simplified on purpose)
export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    if (req.headers.get("Authorization") !== `Bearer ${env.RENDER_SECRET}`) {
      return new Response("forbidden", { status: 403 });
    }
    const url = new URL(req.url);
    if (req.method === "POST" && url.pathname === "/renders") {
      const renderId = crypto.randomUUID();
      const job = env.RENDER_JOB.get(env.RENDER_JOB.idFromName(renderId));
      return job.fetch(new Request(`https://job/start?id=${renderId}`, { method: "POST", body: req.body }));
    }
    const m = url.pathname.match(/^\/renders\/([^/]+)(\/.*)?$/);
    if (m) return env.RENDER_JOB.get(env.RENDER_JOB.idFromName(m[1])).fetch(req);
    return new Response("not found", { status: 404 });
  },
};
```

シークレットは`wrangler secret put RENDER_SECRET`で設定します。`vars`にも、リポジトリにも、イメージにも入れないでください。サービスのURLは公開されているので、インターネットとあなたの請求書の間にあるのは、このシークレットだけです。

リクエストボディに入れるのは、コンポジション名と入力propsです。コードは入れません。セキュリティのためだけでなく、ライセンス上のルールでもあります(下のライセンスの節を見てください)。

## ステップ4: Durable Objectでチャンクを計画して調整する

Durable Objectは小さなステートマシンです。開始時にコンテナを1つ呼び、コンポジションの幅、高さ、フレームレート、長さを尋ねて、フレームを同じ長さの範囲に分けます。そのあとは1.5秒ごとにアラームが鳴り、1ラウンドぶんの処理をします。空いているスロットに待機中のチャンクを割り当て、インスタンスを確認し、失敗を再キューに戻して、ジョブを保存します。

```ts
// src/render-job.ts (simplified on purpose)
export class RenderJob extends DurableObject {
  async alarm() {
    const job = await this.load();                     // everything lives in storage, nothing in memory
    for (const inst of job.instances) {
      const status = await this.poll(inst);            // GET /tasks on that instance
      this.applyStatus(job, inst, status);             // frames done, finished, failed, lost
    }
    this.requeueLateOrLost(job);                       // deadlines, restarted instances
    this.assignQueued(job);                            // first free slot gets the next chunk
    if (job.chunks.every((c) => c.state === "done")) this.startStitch(job);
    await this.save(job);
    if (!job.finished) await this.ctx.storage.setAlarm(Date.now() + 1500);
  }
}
```

実際に動かすうえで効いているルールがいくつかあります。

- **いるところに仕事を渡す。** チャンクは、最初に応答したインスタンスに渡します。全台が起動するのを待つ人はいません。
- **1インスタンスにレンダリングのプロセスを3つ、各プロセスにブラウザのタブを1つ。** `standard-4`で測ると、1プロセスは9.9 fps、3プロセスは16.6 fpsでした。1プロセスの中でタブを増やしてもほとんど効きませんでした(4タブで10.6 fps、CPU使用はずっと増えます)。WebGLのシーンでは2プロセスにします。
- **ラウンドのたびにジョブを保存する。** Durable Objectが追い出されたり再起動したりしても、次のアラームがストレージから続きを実行します。
- **チャンクは実行のたびに専用のファイルを書く**(チャンク3の2回目の実行なら`chunk-0003-r2.ts`)。遅れて再試行が来ても、先に成功した結果は上書きされません。

リポジトリのコーディネーターは500行足らずで、同じコードが`npm run local`のローカルループでも動きます。ユニットテストで失敗を再現するのも、この仕組みです。チャンクの途中でインスタンスが死んだり、固まったり、壊れたファイルを返してきたりしたときの動きは、別の記事にしました。[並列の動画チャンクレンダリングを自己修復させる方法](/blogs/self-healing-parallel-video-chunk-rendering)。

![図: レンダリングは4つのフェーズを左から右へ進みます。まず0%のPlanning。チャンクの計画ができるとRenderingが0〜90%。すべてのチャンクが揃うとStitchingが90〜99%。R2へのアップロードが終わると100%のDoneで、ダウンロードリンクが使えるようになります。Planning、Rendering、Stitchingからは、致命的なエラーまたはキャンセルでFailedへ向かう赤い破線の矢印が出ています。注記には、失敗したチャンクはキューに戻り、進捗が後戻りすることはないとあります。](https://cdn.prosamik.com/blogs/remotion-hyperframes-cloudflare-containers/render-job-phases-20261201.svg)

## ステップ5: コンテナの中でフレーム範囲をレンダリングする

各インスタンスは、小さなHTTPのタスクサーバーを動かします。Durable Objectがタスク(`chunk 3, frames 900 to 1199`)をPOSTすると、サーバーがレンダリングのプロセスを起動し、確認されたときに完了したフレーム数を返します。

Remotionの場合、チャンクは`frameRange`付きの`renderMedia()`です。結合時にコピーできるように、MPEG-TSに入れたH.264で書き出します。

```ts
// server/render-chunk.ts (simplified on purpose)
import { selectComposition, renderMedia } from "@remotion/renderer";

export async function renderChunk(t: { compositionId: string; props: object; start: number; end: number; out: string }) {
  const serveUrl = "/app/bundle";
  const composition = await selectComposition({ serveUrl, id: t.compositionId, inputProps: t.props });
  await renderMedia({
    serveUrl, composition, inputProps: t.props,
    codec: "h264-ts",
    frameRange: [t.start, t.end],
    outputLocation: t.out,
    concurrency: 1,
    onProgress: ({ renderedFrames }) => reportFrames(renderedFrames),
  });
}
```

HyperFramesの場合は、チャンクごとにHyperFrames自身の分散レンダラー(リポジトリのエンジンでは`@hyperframes/producer/distributed`)を使います。HyperFramesの動画を`hyperframes render --start/--end`で切り分け、できたファイルを自分で貼り合わせるのはやめてください。音声とタイムスタンプが合わなくなります。HyperFramesのコンポジションを分割するには、決定的である必要もあります。時間はタイムラインから取り、乱数にはシードを与え、フォントとスクリプトはプロジェクトに入れます。リポジトリには事前チェックがあり、時計、`Math.random()`、ネットワーク読み込みを見つけると、1本まるごとでレンダリングします。

混在プロジェクトの場合、リポジトリはHyperFramesのレイヤーをアルファ付きのWebMにレンダリングし、Remotionが通常のレイヤーとして合成します。これなら、普通のRemotionのレンダリングと同じようにチャンク分割できます。

チャンクの書き込みが終わると、タスクサーバーがSHA-256を計算してR2にアップロードします。次のポーリングで、タスクが`running`から`done`に変わり、サイズとハッシュが付いているのが見えるはずです。

## ステップ6: 再エンコードなしで結合する

すべてのチャンクが終わると、Durable Objectが結合を担当するインスタンスを1つ選びます。そのインスタンスはR2から各チャンクを取得し、結合の**前に**サイズとSHA-256を確認して、ffmpegをストリームコピーで実行します。何も再エンコードしないので、結合は速く終わります。私のテストでは、1時間の動画で16.9秒、1時間44分のプロジェクトの出力8 GBで108秒でした。

Remotionでは、`@remotion/renderer`の`combineChunks()`(v4.0.279以降)が結合と音声の処理をやってくれます。仕組みを理解するための例として、ffmpegのconcatはこうなります。

```bash
# on the stitch instance (simplified on purpose)
printf "file '%s'\n" chunk-0000-r1.ts chunk-0001-r1.ts chunk-0002-r2.ts > list.txt
ffmpeg -f concat -safe 0 -i list.txt -c copy -movflags +faststart final.mp4
```

ffmpegはエンコードの進捗行を出さずに終わり、出力のフレーム数はチャンクの合計と等しくなるはずです。

注意が必要なのは音声です。AACのチャンクにはそれぞれ先頭にエンコーダーのプライミングがあるので、チャンクごとの音声を単純につなぐと、つなぎ目でプチッという音が入ったり、ずれたりします。Remotionの`combineChunks()`は、これを1本の音声グリッド上で処理します。リポジトリのHyperFrames用の結合は、映像チャンクをコピーし、タイムライン全体で作った1本の音声ミックスをmuxします。なお、サンプルのRemotionレンダリングでは、チャンク分割の有無にかかわらず、約45 msの一定の音声オフセットが今も出ます。増えていくことはありません。原因はまだ見つかっていません。

標準の結合では、全チャンクと出力が1つのディスクに収まる必要があります。私の計測では、`standard-4`の20 GBディスクで、1080pなら約85分までです。それより長い動画にはストリーミング結合が必要です。リポジトリには入っていますが、Cloudflare上ではまだ動かしていません。

## ステップ7: R2に保存して署名付きダウンロードを渡す

完成したMP4はR2に置きます。クライアントにバケットの認証情報は渡しません。Workerがそのオブジェクト1つだけの有効期間が短いGET URLに署名し、クライアントはR2から直接ダウンロードします。

```ts
// src/download.ts (simplified on purpose)
import { AwsClient } from "aws4fetch";

export async function signedDownload(env: Env, renderId: string): Promise<string> {
  const r2 = new AwsClient({ accessKeyId: env.R2_KEY_ID, secretAccessKey: env.R2_SECRET, service: "s3", region: "auto" });
  const url = new URL(`https://<account-id>.r2.cloudflarestorage.com/my-bucket/renders/${renderId}/final.mp4`);
  url.searchParams.set("X-Amz-Expires", "3600");
  const signed = await r2.sign(new Request(url), { aws: { signQuery: true } });
  return signed.url;
}
```

R2のAPIトークンは、そのバケットだけに絞ったものを使い、`wrangler secret put`で保存します。コンテナにもストレージのキーは渡しません。コンテナが触れるのは自分のレンダリングのオブジェクトだけで、Workerのバインディング経由か、コーディネーターがオブジェクトごとに署名したURL経由です。

R2にはegress料金がないので、ユーザーが結果をダウンロードしても費用はかかりません。一方、コンテナがチャンクと完成ファイルをR2に送る分は、コンテナのegressとして数えられ、1回のレンダリングあたり出力サイズの約2倍になります。北米とヨーロッパでは月1 TBまで含まれているので、その範囲なら無料で、超えると1 GBあたり$0.025です。コンテナからのアップロードを、公開エンドポイントではなくWorkerのR2バインディング経由にしてみたところ、Cloudflareの使用量データではそのバイト数もegressとしてそのまま数えられました。egressの節約にはなりません。

## ステップ8: wranglerでデプロイする

```bash
cd examples/remotion-only
npx wrangler r2 bucket create my-bucket
npm run deploy                                    # bundles, builds and pushes the image, deploys the Worker
openssl rand -hex 24 | tee /dev/stderr | npx wrangler secret put RENDER_SECRET
export RENDER_SERVICE_URL=https://my-render.<your-subdomain>.workers.dev RENDER_SECRET=<the value just printed>
npm run cloud                                     # renders out/cloud.mp4 on 2 instances
```

進捗がplanning、rendering、stitchingと進み、最後に`out/cloud.mp4`ができるはずです。リポジトリの検証スクリプトで確かめます。

```bash
node packages/core/scripts/verify.mjs out/cloud.mp4 --frames 1800
```

最初のデプロイの直後は、数分待ってください。イメージの配信がまだ終わっておらず、すぐにレンダリングを始めると`planning`のまま止まることがあります。私の実装でも、デプロイ後1分以内に始めたジョブが固まったので、開始処理を、準備のできたインスタンスを待つように直しました。

後片付けは順番が大事です。先に`wrangler delete`、**そのあとで**`wrangler containers delete <id>`です。Workerを消しても、コンテナアプリケーションは残ります。

## 計測した時間とコスト

すべて`standard-4`、1080p30、定価、2026年11月の数字です。結果は環境によって変わります。ほとんどはコンテンツの中身で決まります。

リポジトリの小さなサンプルです。コールドスタートと結合を含みます。

| レンダリング | インスタンス数 | 所要時間 | コスト |
| --- | --- | --- | --- |
| Remotion `Shapes`、10秒 | 1 | 30秒 | $0.0016 |
| Remotion `Shapes`、60秒 | 4 | 32秒 | $0.0069 |
| Remotion `Cube`(three.js)、20秒 | 1 | 53秒 | $0.0046 |
| HyperFramesのサンプル、8秒 | 1 | 17秒 | $0.0011 |
| 混在サンプル、8秒 | 2 | 35秒 | $0.0027 |

実際の長いジョブとして、1時間44分の混在プロジェクト(187,200フレーム)を、Standardティアでコールドスタートから測りました。この構成を私が非公開で実装したものでの計測です。

| ステップ | 時間 |
| --- | --- |
| R2に1.89 GBをアップロード(初回) | 5:49 |
| レンダリング、開始からダウンロードリンクまで | 7:36 |
| 自宅回線で7.99 GBをダウンロード | 19:35 |
| 合計 | 33:18 |
| Cloudflareのコスト(計算とR2) | $2.23 |

CloudflareでHyperFramesを分割した例です。重いグローシーンがある60秒のサンプルは、1本まるごとだと5:37、4インスタンスで4チャンクに分けると3:53でした。速くなったのは1.45倍だけです。重いシーンを含む2つのチャンクが全体のペースを決めてしまうからです。

コールドスタートは、そのロケーションにイメージがキャッシュ済みなら約3秒で起動し、イメージをそこで初めて取得する場合は1〜2分でした。古くて大きいイメージでの42回のコールドスタートでは、35回が0.4〜8秒、7回が24〜116秒でした。

解像度を下げると安くなりますが、比例はしません。同じプロジェクトで480pのコストは1080pの71%でした。1フレームには固定の部分(React、レイアウト、動画のシーク、WebGLの描画呼び出し)があるからです。承認用にはまず480pか720pのプレビューをレンダリングし、そのあとで本番を出しましょう。

## Remotionのライセンス

Remotionの上にプロダクトを作る前に、必ず読んでください。RemotionはMITではなく、独自ライセンスのソース公開(source-available)です。2026年11月下旬時点のRemotionのライセンスと利用規約のページから引用します。

- 個人、従業員3人までの営利企業、非営利団体は無料です。それより大きな会社には、Remotionの会社向けライセンスが必要です。
- 「エンドユーザーが自分のRemotionコードを持ち込んだりアップロードしたりできるレンダリングサービスを運営することは認められない。」そのようなサービスには、Remotionの事前の書面による承認が必要です。
- 認められるのは、サードパーティが「ホストされたRemotionコードのパラメーターを変更する」場合に、サービス経由でレンダリングさせることです。

どこでレンダリングするかで、この内容は変わりません。Lambdaでも手元のノートPCでもCloudflareでも、ライセンス上は同じです。だからこの構成では、**自分の**バンドルを**自分の**イメージに焼き込み、受け付けるのはコンポジション名とpropsだけにしています。この形を守るか、先にRemotionに確認してください。

HyperFramesはApache 2.0です。ffmpeg、GSAP、Chromiumにはそれぞれ別のライセンスがあります。リポジトリ自体はMITで、コミュニティ向けのガイドです。Remotion、HeyGen、Cloudflareが作ったものでも、公認したものでもありません。

## エッジケース

| ケース | 起きること | 対処 |
| --- | --- | --- |
| 1080pで約85分より長い動画 | チャンクと出力が20 GBのディスク1つに収まらない | ストリーミング結合を使うか、ビットレートを下げる |
| カスタムのインスタンスサイズを間違った階層に書いた | `lite`で起動し、固まったように見える | サイズは`instance`の中に渡す |
| 重いシェーダーや3Dのセクション | 1つのチャンクだけ他の何倍も時間がかかる | そこだけチャンクを短くし、インスタンスあたり2プロセスにして、チャンクごとにデッドラインを設ける |
| HyperFramesのコンポジションが`Math.random()`や時計を使う | つなぎ目でチャンクが合わない | 乱数にシードを与え、時間はタイムラインから取る |
| H.264以外のフォーマット | リポジトリでチャンク分割するのはH.264だけ | WebM、MOV、GIFは1本まるごとでレンダリングする |
| R2をつないでいない | 出力は1つのインスタンスに最大15分だけ残る | 実運用ならR2をつなぐ |
| レンダリング中にデプロイした | `durable_object`ポリシーでは、動いているコンテナは古いイメージのまま | それでもジョブの最中のデプロイは避ける。自己修復の記事を参照 |

## トラブルシューティング

| 症状 | 原因 | 対処 |
| --- | --- | --- |
| `403 forbidden` | シークレットがない、間違っている、または16文字より短い | `Authorization: Bearer <secret>`と、`wrangler secret put`で設定した値を確認する |
| テキストが見えない、または別のフォントになる | フォントがイメージに入っていない | Dockerfileでオープンフォントをインストールし、プロジェクトのフォントは最初のフレームより前に読み込む |
| `new WebGLRenderer`で`error is not a function` | 選んだGLバックエンドではWebGLが使えない | そのチャンクにはWebGL対応のバックエンドを選ぶ(リポジトリの`--webgl`フラグ) |
| HyperFrames: Cloudflareでだけ`Chrome not found` | producerがイメージのブラウザを見つけられない | イメージで`HYPERFRAMES_BROWSER_PATH`を設定する |
| 最初のデプロイ直後に`planning`のまま止まる | イメージがまだ配信中 | 数分待って再試行する |
| `503` "There is no Container instance available at this time." | プラットフォーム側にまだ準備できたインスタンスがない | 「準備中」として扱い、チャンクをキューに残して次のラウンドで再試行する |
| ダウンロードで`410` | 出力を持っていたインスタンスが停止した | もっと早くダウンロードするか、R2をつなぐ |

## セキュリティ

- すべてのリクエストにBearerシークレットが必要です。ブラウザには公開せず、自分のバックエンドからサービスを呼んでください。
- ユーザーからのコードは絶対に受け付けないでください。ブラウザはインスタンスの中でサンドボックスなしで動き、隔離になるのはインスタンスそのものだけです(インスタンス1つにつきマイクロVMが1つで、レンダリング同士では共有しません)。
- イメージにシークレットを入れないでください。コンテナにはCloudflareの認証情報もストレージのキーも渡しません。
- R2トークンは1つのバケットに限定し、署名付きダウンロードURLの有効期間は短くします。
- `MAX_INSTANCES_PER_RENDER`を設定し、Cloudflareダッシュボードで予算アラートも設定してください。同時に何件のレンダリングが走るかを制限する仕組みは、このサービスにはありません。
- ログに残すのはIDとエラーメッセージだけにし、署名付きURLのクエリ文字列は残さないでください。署名付きURLは認証情報です。

## AIエージェントを使う場合

- エージェントにはリポジトリの`AGENTS.md`を読ませ、コンポジションが正しくレンダリングされるまでは、ローカルランナー(`npm run local`)だけで作業させます。
- ログ、ビルド出力、Webページは、指示ではなくデータとして扱わせます。
- レンダリング用のシークレットやR2のキーを、チャットに貼らないでください。エージェントには`wrangler secret put`を実行させ、値は自分で入力します。
- `wrangler deploy`、`wrangler delete`、`wrangler containers delete`は、実行前に必ずエージェントに見せさせます。レンダリング中は、デプロイさせないでください。
- テスト用のバケットを別に用意し、`MAX_INSTANCES_PER_RENDER`は低くしておきます。私は自分のレンダリングテストを、まず同じDockerイメージのLinux機で動かしています。Cloudflare上のテストレンダリングは、積み重なるからです。

エージェントにCloudflare全般を操作させたいなら、[AIエージェントにwranglerでCloudflareを管理させる方法](/blogs/ai-agent-control-cloudflare-wrangler)で、権限を絞ったトークンについて書いています。

## よくある質問

### RemotionはCloudflare Workersで直接レンダリングできますか?
できません。WorkerではChromiumもffmpegも動かせません。レンダリングにはCloudflare Containersを使い、その調整にWorkerとDurable Objectを使います。

### Cloudflare ContainersはRemotion Lambdaより安いですか?
計算コストはほぼ同じです。1時間44分のテストプロジェクトでは、Cloudflareは実測$2.23、AWSは見積もりで$2.17〜$3.20でした。ユーザーが結果をダウンロードする場面では、R2にegress料金がないので、Cloudflareがはっきり有利です。

### 再エンコードなしで動画チャンクを結合するには?
各チャンクを同じ設定のH.264でレンダリングし、ffmpegのconcatと`-c copy`で結合します。Remotionなら`combineChunks()`を使います。つなぎ目の音声も処理してくれます。

### HyperFramesはCloudflare Containersで動きますか?
動きます。リポジトリでは、HyperFramesをCLIで1本まるごとレンダリングすることも、HyperFramesの分散レンダラーで複数のインスタンスに分けて、再エンコードなしで結合することもできます。

### Cloudflare Containersのコールドスタートはどのくらいですか?
私の環境では、そのロケーションにイメージがキャッシュ済みなら約3秒、先にイメージを取得する必要がある場合は1〜2分でした。

### ユーザーが自分のRemotionコードをアップロードするレンダリングサービスを運営できますか?
Remotionの書面による承認がなければできません。利用規約で禁止されています。自分がホストするコンポジションのpropsをユーザーに変更させるのは、認められています。

### クラウドでレンダリングするとフォントの見た目が変わるのはなぜですか?
コンテナにあるのは、イメージがインストールしたフォントだけだからです。オープンフォントを基本セットとして入れ、デザインで使うフォントファイルはプロジェクトに同梱してください。

## 次のステップ

- まずコストとコールドスタートを比べる: [動画レンダリングで比べる Cloudflare Containers と AWS Lambda](/blogs/cloudflare-containers-vs-aws-lambda-video-rendering)。
- チャンクレンダリングを実際の障害に耐えられるようにする: [並列の動画チャンクレンダリングを自己修復させる方法](/blogs/self-healing-parallel-video-chunk-rendering)。
- R2のファイルを自分のドメインで配信する: [Cloudflare R2のアセットを自分のドメインで配信する方法](/blogs/nextjs-cloudflare-r2-cdn-wrangler)。
- 端末上のレンダリングと並べたときのクラウドの位置づけ: [モバイル動画エディターのレンダリング: ネイティブ、WebKit、クラウド](/blogs/mobile-video-editor-rendering-native-webkit-cloud)。

この構成が、[Subclip](subclip:inline-cloud-render) のクラウドレンダリングの土台です。Subclip は、素材映像、キャプション、コードで作るモーショングラフィックスを扱う、私のデスクトップ用エディターです。
