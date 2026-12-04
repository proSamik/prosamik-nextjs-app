---
title: "Coolify で Next.js の JavaScript heap out of memory を解決する方法（サイトを落とさずに）"
seoTitle: Coolify で Next.js の heap out of memory を解決する方法
description: メモリリークで Coolify 上の Next.js が再起動されず 503 を返し続けました。クラッシュログの読み方、Docker が再起動しなかった理由、追加した監視 cron を紹介します。
category: デプロイ
publishedAt: 2026-12-04T08:50:00+05:30
updatedAt: 2026-12-04T17:34:00+05:30
order: 148
readTime: 12 min
primaryKeyword: nextjs javascript heap out of memory
keywords: [nextjs javascript heap out of memory, ineffective mark-compacts near heap limit, node メモリリーク docker, coolify コンテナ unhealthy 再起動, docker unhealthy コンテナ 再起動, heapsnapshot-near-heap-limit, max-old-space-size nextjs, coolify 503 site not available]
related: [nextjs-dynamic-routes-503-scraper-coolify, coolify-healthcheck-nextjs-docker-railpack, nextjs-logs-in-coolify, new-relic-vs-sentry-nextjs-coolify]
subclipBlurb: Subclip はデスクトップ向けの動画エディタです。公式サイトは Next.js と Coolify で動いていて、今回のリークはそのウェブアプリで起きました。
rankizzBlurb: Rankizz は、ページが Google で上位に出ているか、AI 検索で引用されているかを追跡します。数分の 503 も、トラフィックの変化から見逃しません。
---

UTC の午前 2 時、Coolify 上の Next.js アプリが落ちて、Traefik の「Site not available」503 ページが表示されました。前日にも同じ症状が出ましたが、原因は別でした。キャッシュのないページを叩き続けるスクレイパーです([その話はこちら](/blogs/nextjs-dynamic-routes-503-scraper-coolify))。今回はトラフィックが普通で、原因は Node プロセスのメモリリークでした。ヒープが上限に近づくとガベージコレクションが止まらなくなり、リクエストは 1 件 10〜30 秒かかるようになって、ヘルスチェックがタイムアウトしました。

いちばん困ったのは、何も再起動してくれなかったことです。Docker がコンテナを再起動するのはプロセスが終了したときだけで、GC に張りついたプロセスは終了していません。ただ応答できないだけです。

この記事では、ログからクラッシュを読み解いた方法、コンテナが壊れたままだった理由、いまサイトを守っている監視 cron、そしてリーク本体の探し方をまとめます。

![図:コンテナは約 950 MB で起動し、メモリは 1 時間に約 2 GB ずつ増え、V8 のヒープは上限の 2.2 GB に近づき、ガベージコレクションが CPU 155% で止まらなくなって、リクエストは 10〜30 秒かかる。メモリが上限ぎりぎりで止まると、/api/health が 3 回タイムアウトし、Coolify がコンテナを unhealthy にして、プロセスは生きたまま Traefik が 503 ページを返すため、誰も再起動しない。上限を超えると V8 が "JavaScript heap out of memory" で終了し、Docker が再起動する。対策:5 分ごとの監視 cron が、unhealthy または 3 GB 超のときにコンテナを再起動する。](https://cdn.prosamik.com/blogs/nextjs-heap-out-of-memory-coolify-watchdog/heap-leak-outage-chain-20261204.svg)

## 先に結論

1. コンテナのログで `heap out of memory` を検索します。見つかれば、落ちたのはサーバーではなく Node プロセスのヒープです。
2. プロキシのアクセスログでトラフィックを確認します。1 分あたりのリクエスト数が普通なら、アクセス急増ではなくリークです。
3. Docker は `unhealthy` を理由にコンテナを再起動しません。ホスト側の cron で、unhealthy またはメモリ上限超えのときに再起動させましょう。
4. cron は安全に作ります。デプロイ中、ローリングデプロイ中、起動から 10 分以内は何もしません。
5. リークはヒープスナップショットで探します。Node を `--heapsnapshot-near-heap-limit=1` 付きで起動し、Chrome DevTools でスナップショットを比較します。

## 動かしていた環境

| 項目 | 内容 |
| --- | --- |
| アプリ | デスクトップ向け動画エディタ Subclip のマーケティングサイトとウェブアプリ |
| フレームワーク | Next.js 16.3、App Router、standalone 出力、Dockerfile ビルド |
| ランタイム | Node.js 24、New Relic エージェント 14.3.4(`node -r` でプリロード) |
| ホスト | Coolify、Traefik プロキシ、アプリのコンテナは 1 つ |
| サーバー | 2 vCPU、8 GB RAM の VPS |
| ヘルスチェック | `/api/health`、30 秒ごと、タイムアウト 10 秒、リトライ 3 回 |
| 時期 | 2026 年 12 月 |

## 障害のようす

訪問者には、約 6 分間そっけない 503 ページが表示されました。サーバー側ではこうなっていました。

- コンテナは `unhealthy` でした。
- CPU は 155%(2 コアのほぼ全部)、メモリは 3.6 GB を使っていました。
- 数バイトを返すだけの `/api/health` に 10 秒以上かかっていました。
- `docker inspect` では `RestartCount: 1`、`OOMKilled: false` でした。

再起動が 1 回あるということは、その夜のうちにすでに一度クラッシュしていたということです。`OOMKilled: false` は、Linux カーネルが落としたわけではないという意味です。

## 「JavaScript heap out of memory」とは

JavaScript が作るオブジェクト(文字列、配列、DB から取った JSON、レンダリングした HTML、キャッシュのエントリ)は、すべて**ヒープ**というメモリ領域に置かれます。Node は Chrome と同じ V8 エンジンで JavaScript を動かし、V8 がこのヒープを管理します。自分でメモリを解放することはありません。代わりに**ガベージコレクタ**(GC)が、どこからも参照されなくなったオブジェクトを定期的に見つけて解放してくれます。

V8 はヒープを 2 つに分けています。

| 領域 | 置かれるもの | 掃除の方法 |
| --- | --- | --- |
| 新世代 | 短命な新しいオブジェクト(1 リクエスト分のデータなど) | **Scavenge**:小さくて速く、ひんぱんに実行される |
| 旧世代 | 何度かの Scavenge を生き延びたオブジェクト(キャッシュ、モジュール、長く使う接続など) | **Mark-Compact**:生きているオブジェクトをすべてたどるので遅く、JavaScript が止まる |

メモリのほとんどは軽い Scavenge で解放されます。リクエストが終わるとオブジェクトに到達できなくなり、消えていきます。問題になるのは、オブジェクトが旧世代に**昇格**し続けて、いつまでも消えないときです。

旧世代にはサイズの上限があります。ヒープがそこに近づくと、V8 は空きを作るために Mark-Compact をどんどん頻繁に走らせます。オブジェクトはまだ使われているので、1 回ごとに解放できる量は減っていきます。これが「遅くなる局面」です。

- **GC が動いている間、JavaScript は止まります。** Node はコードを 1 スレッドで動かすので、GC 中はどのリクエストも処理されません。ヘルスチェックもです。
- **CPU が 100% を超えます。** V8 は GC の一部をヘルパースレッドで実行するため、Node プロセス 1 つで複数コアを使えます。私の環境では 2 コアのサーバーで 155% でした。
- **50 ms で済んでいたリクエストが 10〜30 秒かかります。** GC の停止待ちが積み重なるためです。

最後には、どこかの割り当てがメモリを要求し、完全な Mark-Compact でも足りず、V8 が `FATAL ERROR: ... JavaScript heap out of memory` でプロセスを止めます。このエラーはコードでは捕まえられません。プロセスはそこで消えます。

つまり「heap out of memory」は、サーバーの RAM が足りないという意味ではありません。**JavaScript のヒープが V8 の上限に達した**という意味で、原因はたいてい次の 2 つのどちらかです。

| 原因 | 何が起きるか | 見え方 |
| --- | --- | --- |
| **リーク** | もう不要なオブジェクトへの参照を何かが持ち続ける。増える一方のキャッシュ、リクエストごとに追加されるイベントリスナー、リクエストのデータを抱えたタイマーやクロージャなど | メモリがじわじわ増え続け、毎回ほぼ同じ時間でクラッシュする |
| **スパイク** | 1 つのリクエストが大量のデータを一度に読み込む。テーブル全体や大きなファイルをメモリに載せるなど | メモリが急にはね上がる。特定のリクエストの直後であることが多い |

私のケースは前者でした。

## ログからクラッシュを読む

前回のクラッシュの答えは、コンテナのログに残っていました。

```bash
docker logs --since 6h <container> 2>&1 | grep -B2 -A12 "heap out of memory"
```

```text
<--- Last few GCs --->
2798096 ms: Scavenge 2008.0 (2034.7) -> 1994.6 (2036.3) MB, 11.95 / 0.00 ms  (average mu = 0.350, current mu = 0.269) allocation failure;
2800390 ms: Mark-Compact (reduce) 2015.0 (2042.0) -> 1978.2 (1998.5) MB, ...
FATAL ERROR: Ineffective mark-compacts near heap limit Allocation failed - JavaScript heap out of memory
----- Native stack trace -----
 1: 0x757658 node::OOMErrorHandler(char const*, v8::OOMDetails const&) [next-server (v16.3.4)]
```

GC の行の読み方です。`2015.0 (2042.0) -> 1978.2 (1998.5) MB` は、その回収の前後で、使用中のヒープ(と確保済みのヒープ)がどう変わったかを表しています。`mu` は**ミューテータ使用率**で、GC ではなく自分の JavaScript が動けた時間の割合です。`current mu = 0.269` は、クラッシュ直前には時間の約 73% を GC が使っていたということです。

ここから分かることは 4 つあります。

- **「Ineffective mark-compacts near heap limit」** は、ガベージコレクタが完全な回収をかけたのにほとんど解放できなかったという意味です。2015 MB が 1978 MB になっただけで、上限は約 2.2 GB でした。そのメモリはまだ何かに参照されているので解放できません。リークの典型的な姿です。
- **Scavenge でさえ追いつけていません。** ここでの「allocation failure」は、新しいオブジェクトが入らなかったので V8 が先に回収する必要があった、という意味です。ほぼすべてが使用中なので、ほとんど解放されません。
- **クラッシュはプロセス起動から 2,800,390 ms、約 47 分後でした。** 各 GC 行の先頭の数字がそれです。決まった時間で死ぬプロセスは、特定の悪いリクエストに反応しているのではなく、一定のペースでリークしています。
- **カーネルではなく、V8 が諦めています。** V8 には独自のヒープ上限があり、そこに達するとプロセスを中断します。`OOMKilled` が false だったのはそのためです。コンテナ自体にメモリ制限はなく、サーバーにも空き RAM がありました。

ヒープの上限は、コンテナの中で確認できます。

```bash
docker exec <container> node -e 'console.log(require("v8").getHeapStatistics().heap_size_limit / 1048576)'
```

8 GB のサーバーでは `2240` と出たので、約 2.2 GB です。Node は既定値をマシンのメモリから決めていて、`--max-old-space-size` で変更できます。コンテナ全体のメモリ(3.6 GB)がヒープより大きいのは、バッファ、ネイティブコード、コード本体がヒープの外にあるからです。

## トラフィック急増の可能性を除外する

前日はスクレイパーが同じ 503 を引き起こしていたので、まずトラフィックを確認しました。ホスト上の Traefik の JSON アクセスログには、リクエストごとに 1 行あります。障害前のアプリへのリクエスト数を 1 分単位で見ます。

```bash
zcat -f /data/coolify/proxy/access.log* \
  | jq -r 'select(.RequestHost=="example.com") | .time[0:16]' \
  | sort | uniq -c | tail -30
```

1 分あたり 50〜100 リクエストのままで、いつも通りでした。変わっていたのは 1 リクエストにかかる時間です。`Duration`(ナノ秒)を 1 分ごとに合計すると、跳ね上がっているのがはっきり分かります。

```bash
zcat -f /data/coolify/proxy/access.log* \
  | jq -r 'select(.RequestHost=="example.com") | "\(.time[0:16]) \(.Duration/1e9)"' \
  | awk '{s[$1]+=$2} END {for (m in s) printf "%s %.0f s\n", m, s[m]}' | sort | tail -30
```

リクエスト数は同じなのに、合計時間は 10 倍です。アプリが勝手に遅くなっていました。アクセスが殺到したなら、両方の数字が一緒に増えます。

## コンテナが再起動しなかった理由

この状況の終わり方は 2 通りあって、自力で直るのは片方だけです。

| 起きること | 結果 |
| --- | --- |
| ヒープが上限を超える | V8 が中断してプロセスが終了し、Docker がコンテナを再起動する。短い障害で済む |
| ヒープが上限ぎりぎりで止まる | ガベージコレクションが止まらない。プロセスは生きているので Docker は何もしない。ヘルスチェックが失敗し、Traefik がコンテナをルーティングから外し、誰かが手で再起動するまで 503 が続く |

午前 2 時に当たったのは後者です。素の Docker は `unhealthy` を理由にコンテナを再起動しません。ヘルスチェックはステータスを変えるだけで、Traefik がそのステータスを見てトラフィックを送るのをやめます。コンテナが 1 つしかなければ、ルーティング先がなくなります。

## 監視 cron

コンテナを再起動すればメモリは解放されます。メモリは Node プロセスのものなので、外からは片づけられません。

手っ取り早いのは 1 時間ごとの再起動ですが、やりませんでした。コンテナが 1 つだと、メモリが正常でも再起動のたびに約 20 秒の 503 が出ます。代わりに 5 分ごとにスクリプトを動かし、おかしいときだけ再起動します。

![図:5 分ごとに cron が監視スクリプトを実行する。Coolify のデプロイ中(coolify-helper コンテナがある)なら何もしない。アプリのコンテナがちょうど 1 つでなければローリングデプロイ中なので何もしない。コンテナの稼働が 10 分未満なら何もしない。unhealthy またはメモリが 3 GB 超なら、docker restart でコンテナを再起動して理由を記録する。それ以外は何もしない。](https://cdn.prosamik.com/blogs/nextjs-heap-out-of-memory-coolify-watchdog/watchdog-decision-flow-20261204.svg)

ホストに `~/bin/app-watchdog.sh` として保存します。

```bash
#!/usr/bin/env bash
set -u
APP_PREFIX="your-coolify-app-uuid"   # container names start with it
MEM_LIMIT_MB="${MEM_LIMIT_MB:-3072}"
MIN_UPTIME_S=600
LOG="$HOME/app-watchdog.log"
log() { echo "$(date -u +%FT%TZ) $*" >> "$LOG"; }

# A deploy is running: leave the containers alone.
docker ps --format '{{.Names}}' | grep -q '^coolify-helper' && exit 0

# Exactly one app container, or it's a rolling deploy.
names=$(docker ps --format '{{.Names}}' | grep "^${APP_PREFIX}")
[ "$(echo "$names" | grep -c .)" -eq 1 ] || exit 0
c="$names"

# Give a fresh container time to boot and pass its healthcheck.
started=$(docker inspect -f '{{.State.StartedAt}}' "$c")
age=$(( $(date +%s) - $(date -d "$started" +%s) ))
[ "$age" -ge "$MIN_UPTIME_S" ] || exit 0

health=$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{end}}' "$c")
mem_mb=$(docker stats --no-stream --format '{{.MemUsage}}' "$c" | awk '{print $1}' \
  | sed 's/B$//' | numfmt --from=iec-i --to-unit=1048576 2>/dev/null | cut -d. -f1)
mem_mb=${mem_mb:-0}

reason=""
[ "$health" = "unhealthy" ] && reason="unhealthy"
[ "$mem_mb" -gt "$MEM_LIMIT_MB" ] && reason="${reason:+$reason, }memory ${mem_mb} MB > ${MEM_LIMIT_MB} MB"

if [ -n "$reason" ]; then
  log "restart $c (up ${age}s): $reason"
  docker restart "$c" >/dev/null 2>&1 && log "restarted $c" || log "restart FAILED for $c"
fi
```

実行権限をつけて、`docker` を使えるユーザーの crontab に追加します。

```bash
chmod +x ~/bin/app-watchdog.sh
(crontab -l 2>/dev/null; echo '*/5 * * * * $HOME/bin/app-watchdog.sh') | crontab -
```

それぞれのチェックを入れた理由です。

- **コンテナ名ではなく Coolify のアプリ UUID を使います。** Coolify はコンテナ名にデプロイ時のタイムスタンプを付けるので、名前はデプロイのたびに変わります。UUID のプレフィックスは変わりません。
- **`coolify-helper` が動いている間はスキップします。** このコンテナはビルドやデプロイの間だけ存在します。デプロイの途中でアプリを再起動すると、Coolify がどのコンテナが最新か分からなくなることがあります。
- **アプリのコンテナが 2 つあるときはスキップします。** ローリングデプロイでは新旧のコンテナが並んで動き、新しいほうはまだ起動中のことが多いからです。
- **最初の 10 分はスキップします。** Next.js はウォームアップ中に CPU とメモリを多めに使いますし、ヘルスチェックにも開始待ちの猶予があります。
- **`numfmt` の前に `sed 's/B$//'` を入れます。** `docker stats` は `849.2MiB` と出力しますが、`numfmt` が理解できるのは `849.2Mi` までです。
- **上限は 3 GB です。** ヒープの上限は約 2.2 GB で、コンテナはヒープより約 1 GB 多く使います。3 GB を超えると、遅くなる局面の目前です。実際の値は自分のサーバーの数字を見て決めてください。

最初の 1 時間以内に、さっそく本番で発動しました。

```text
2026-12-04T03:05:03Z restart <container> (up 3658s): memory 3139 MB > 3072 MB
2026-12-04T03:05:14Z restarted <container>
```

アプリは 1 時間で約 950 MB から 3.1 GB まで増えていました。`docker restart` に 11 秒かかり、その約 20 秒後にサイトが復帰しました。監視がなかったら、誰かが気づくまでまた 503 が続いていたはずです。

## ほかの対策

| 方法 | 内容 | そこで止めなかった理由 |
| --- | --- | --- |
| `--max-old-space-size` を下げる | V8 が早めにクラッシュして Docker が再起動する | クラッシュ前の遅くなる局面は、早まるだけでなくならない |
| Coolify でコンテナのメモリ制限を設定する | 上限でカーネルがコンテナを落とし、Docker が再起動する | これも遅くなる局面のあとにしか効かない。しかも制限が低すぎると、大きなページのビルド中にアプリが落ちる |
| レプリカを 2 つにする | 片方を再起動している間、もう片方がトラフィックを処理できる | Coolify は 1 台のサーバーでは、ローリングデプロイ中を除いてアプリごとにコンテナ 1 つで動かす |
| 1 時間ごとに再起動する | メモリを定期的に解放できる | メモリが正常でも、毎時間約 20 秒の 503 が出る |

監視とヒープ上限を組み合わせれば、サイトは落ちずに済みます。ただし、リークそのものは直りません。

## 次のインシデントの前にメモリ上限を設定する

小さなサーバーが Next.js アプリにメモリを食われるのは、リークだけが原因ではありません。ビルドやオンデマンドのレンダリングでも起きます。どちらも事前に上限をかけられます。

1. **ビルドワーカーに上限をかけます。** `next.config.ts` に `experimental: { cpus: 2 }` を書きます。静的生成ワーカーは 1 つあたり約 1 GB を使うことがあり、Coolify はアプリが動くのと同じサーバーでビルドします。
2. **ヒープに上限をかけます。** `NODE_OPTIONS=--max-old-space-size=<MB>` を実行時専用の変数として設定します。Coolify では「Available at Buildtime」のチェックを外してください。そうしないと `next build` も同じ小さなヒープで動き、失敗します。
3. **コンテナのメモリ上限を設定します。** ヒープ上限より約 400 MB 多くしておけば、アプリがデータベースを圧迫する前に、カーネルが再起動してくれます。
4. **プリレンダできるものはプリレンダします。** `opengraph-image` のルートも含め、データベース読み取りは `unstable_cache` でキャッシュします。

それぞれの効果は、4,800 ページのビルドで前後の数値を測りました。[VPS 上の Next.js アプリのメモリ上限を設定する方法](/blogs/nextjs-memory-limits-vps-coolify)にまとめています。

## リークを探す

1 時間ごとの再起動は解決ではありません。何がメモリを抱えているのか調べるには、ヒープスナップショットが必要です。ヒープ上のすべてのオブジェクトと、それを生かしているものが書かれたファイルです。

**スナップショットを自動で取る。** Coolify のアプリの環境変数に次を追加して、再デプロイします。

```bash
NODE_OPTIONS=--heapsnapshot-near-heap-limit=1
```

ヒープが上限に近づくと、Node がプロセスの作業ディレクトリに `.heapsnapshot` ファイルを書き出します。`docker restart` ではコンテナのファイルが残るので、あとからコピーして取り出せます。再デプロイするとコンテナが置き換わるので、次のデプロイの前にファイルをコピーしておきましょう。

```bash
docker exec <container> sh -c 'ls -la /app/*.heapsnapshot'
docker cp <container>:/app/<file name from ls>.heapsnapshot .
```

ファイル名には日付、時刻、プロセス ID が入っていて、たとえば `Heap.20261204.030412.1.0.001.heapsnapshot` のようになります。`/app` は、一般的な Next.js standalone の Dockerfile での作業ディレクトリです。

スナップショットの書き出しには、ヒープと同じくらいの空きメモリが必要で、その間アプリはしばらく止まります。監視の上限は、再起動より先にスナップショットが書き終わる高さに設定してください。

**または、手動で 2 回取る。** `NODE_OPTIONS` に `--heapsnapshot-signal=SIGUSR2` を追加し、メモリが約 1.2 GB のときと約 2 GB のときにシグナルを送ります。一般的な Next.js のイメージでは、Node がコンテナ内のプロセス 1 番として動くので、Docker からそのままシグナルを送れます。

```bash
docker kill --signal=SIGUSR2 <container>
```

**比較する。** Chrome DevTools の Memory タブを開き、2 つのファイルを読み込みます。「Comparison」ビューを選び、「Size Delta」で並べ替えます。2 つのスナップショットの間で増えたものがリークです。オブジェクトをクリックして「Retainers」パネルを見ると、それを生かしている参照の連なりが分かります。たいていは、モジュールレベルの変数にたどり着きます。

### 最有力の容疑者:APM エージェント

ログにはもう 1 つ手がかりがありました。クラッシュの数分前から、New Relic エージェント(バージョン 14.3.4、`node -r` で読み込み)が同じ警告を何百回も出していました。

```text
{"name":"newrelic","level":40,"msg":"Cannot execute the operation on ended Span {traceId: ...
```

コンテナ起動からの 1 時間ごとの件数を数えます。

```bash
docker logs --since 12h <container> 2>&1 | grep 'ended Span' | cut -c80-92 | sort | uniq -c
```

約 4 時間で 1,112 件あり、件数はトラフィックに合わせて増減していました。Next.js 16 は独自の OpenTelemetry スパンを作り、私のエージェントはそれを読む設定です(`newrelic.js` の `opentelemetry: { enabled: true }`)。すでに終了したスパンを操作しようとする警告は、終わったリクエストのデータをエージェントがまだ抱えていることを示唆します。それはまさにリークになりやすい種類のものです。

まだ確定ではありません。確かめるのは簡単で、数時間 `NEW_RELIC_ENABLED=false` にして、メモリが相変わらず 1 時間に約 2 GB ずつ増えるかを見るだけです。エージェントと Sentry の比較は [Next.js 向け New Relic と Sentry の比較(Coolify 編)](/blogs/new-relic-vs-sentry-nextjs-coolify)にまとめました。

### なぜ今になって出たのか

エージェントは何か月も動いていました。私の推測はこうです。main ブランチへ頻繁にプッシュしていて、プッシュのたびにアプリが再デプロイされ、新しいコンテナが立ち上がります。1 時間も生きないコンテナは、ヒープ上限に近づくことがありません。今回の夜は、初めてデプロイのない長い時間が続いたので、リークがヒープを埋める時間があったのです。

### ほかのよくある原因

- **サイズ制限のないモジュールレベルの `Map` や配列のキャッシュ。** Node の定番リークです。増える一方のキャッシュです。
- **ファイル全体をバッファするルート。** 動画を `arrayBuffer()` でメモリに読み込むダウンロード用ルートは、リクエストが終わるまでそれを抱えます。これはリークではなくスパイクですが、終わらないリクエストがあるとリークになります。

テストとスナップショットで原因が確定したら、この記事を更新します。

## トラブルシューティング

| 症状 | 考えられる原因 | 確認すること |
| --- | --- | --- |
| 503 ページ、コンテナが `unhealthy`、再起動 0 回、CPU が高い | アプリがビジー状態で応答できない。遅くなる局面のリーク、またはキャッシュのないリクエストが多すぎる | `docker stats`、続けてアクセスログのトラフィック |
| `RestartCount` が増えた、`OOMKilled: false` | V8 が自分のヒープ上限に達して中断した | `docker logs` で `heap out of memory` を検索 |
| `RestartCount` が増えた、`OOMKilled: true` | コンテナがメモリ制限に達して、カーネルが落とした | Coolify でのアプリのリソース制限 |
| 監視が何も再起動しない | `APP_PREFIX` が違う、または cron のユーザーが `docker` を実行できない | `bash -x` でスクリプトを手動実行する |
| `numfmt: invalid suffix in input` | `docker stats` は `MiB` と出すが、`numfmt` は `Mi` を想定している | `numfmt` の前に末尾の `B` を取り除く |
| デプロイ中に監視が再起動する | デプロイのチェックが自分の環境に合っていない | デプロイ中に `docker ps` を実行して、ヘルパーのコンテナを探す |

## よくある質問

### 「Ineffective mark-compacts near heap limit」はどういう意味ですか?
V8 がヒープ上限の近くで完全なガベージコレクションを実行したのに、ほとんど解放できず、プロセスを中断したという意味です。コードのどこかがそのメモリへの参照を持ち続けています。リークか、1 つのリクエストが大量のデータを読み込んでいるかのどちらかです。

### Docker は unhealthy なコンテナを再起動してくれますか?
いいえ。素の Docker と Docker Compose では、ヘルスチェックに失敗してもステータスが `unhealthy` に変わるだけです。再起動ポリシーが働くのは、プロセスが終了したときだけです。Traefik のようなプロキシは、そのステータスを見てコンテナへのトラフィックを止めます。再起動するには、cron のような別の仕組みが必要です。

### とりあえず --max-old-space-size を増やせばいいですか?
通常の処理でアプリがもっとメモリを必要とする場合だけです。リークがあるなら、ヒープを大きくしてもクラッシュが先延ばしになるだけで、その前の遅くなる局面はむしろ長くなります。GC のたびにたどるメモリが増えるからです。

### コンテナのメモリが Node のヒープ上限より大きいのはなぜですか?
ヒープに入るのは JavaScript のオブジェクトだけです。バッファ、ネイティブモジュール、コンパイル済みコード、スレッドのスタックはヒープの外にあります。Next.js サーバーだと、合計はヒープより約 1 GB 多くなることがよくあります。

### cron から Coolify のコンテナを再起動しても安全ですか?
デプロイとローリングデプロイを避け、新しいコンテナには触らないようにしていれば、問題ありません。`docker restart` は同じコンテナを再起動するので、Coolify から見たコンテナは変わりません。アプリが起動するまでの数秒は 503 になります。

## 次のステップ

- 次のインシデントの前に、ビルド時と実行時のメモリに上限をかけましょう:[VPS 上の Next.js アプリのメモリ上限を設定する方法](/blogs/nextjs-memory-limits-vps-coolify)
- ヘルスチェックが軽く、正しく設定されているか確認しましょう:[Coolify での Next.js ヘルスチェック](/blogs/coolify-healthcheck-nextjs-docker-railpack)
- Coolify からアプリのログを読みましょう:[Coolify での Next.js ログ確認](/blogs/nextjs-logs-in-coolify)
- 同じ 503 を起こすもう 1 つの原因も切り分けましょう:[スクレイパーで Coolify 上の Next.js アプリが落ちた話](/blogs/nextjs-dynamic-routes-503-scraper-coolify)

サイトが復旧したら、[Rankizz](rankizz:inline-guide-tracking) で、ダウンタイムが Google の順位や AI 検索での引用に響いていないか確認できます。
