---
title: クラウドジョブをクレジットで課金する方法(先に予約、成功したら請求、失敗は無料)
seoTitle: クラウドジョブのクレジット課金:予約して成功時に精算
description: 長時間のクラウドジョブをクレジットで課金する方法です。開始時に見積りを予約し、ジョブ単位の HMAC トークンで認証し、署名付きで冪等な Webhook で精算します。失敗は無料です。
category: 開発者ツール
publishedAt: 2026-12-01T06:27:17+05:30
updatedAt: 2026-12-01T06:27:17+05:30
order: 133
readTime: 16 min
primaryKeyword: クラウドジョブ クレジット課金
keywords: [クレジット課金 実装, クレジット 予約 課金, 従量課金 クレジット, 冪等 Webhook 課金, HMAC ジョブトークン, 成功時課金, クレジット台帳 Postgres, アカウント単位 同時実行数 制限, クラウドレンダリング 課金, 失敗ジョブ 無料]
related: [price-in-app-credit-passes-apple-cut, revenuecat-virtual-currency-shared-credits, mobile-video-editor-rendering-native-webkit-cloud, mcp-relay-cloudflare-durable-objects]
subclipBlurb: Subclip のデスクトップ動画エディタは、クラウドレンダリングをこの方式で課金しています。Render を押した時点でクレジットを予約し、完了したレンダリングが実際に使った分だけを請求し、失敗したレンダリングは無料です。
rankizzBlurb: Rankizz は、このような課金やアーキテクチャの解説記事が Google で上位に入っているか、AI 検索で引用されているかを追跡できます。Web アプリ、REST API、MCP サーバーがそろっています。
---

クラウドジョブのクレジット課金は、3 つの動きで考えるとうまくいきます。ジョブの開始時に見積り分のクレジットを予約し、成功したら実際のコストを請求し(予約した額は絶対に超えません)、使わなかった分はすべて解放します。失敗したジョブは、ユーザーに 1 クレジットもかかりません。キャンセルした場合は、そこまでに使った計算リソース分だけを払ってもらいます。

この記事は、長時間かかる処理をクレジットで売っている人向けです。動画のレンダリング、AI 生成、バッチエクスポート、ビルドなどが当てはまります。課金フロー全体、汎用的な Postgres スキーマ、予約のトランザクション、1 ジョブ限定の短命なジョブトークン、2 回呼ばれても安全な Webhook ハンドラーまで、ひととおり紹介します。

実際に作ったものがもとになっています。自作のデスクトップ動画エディタ Subclip のクラウドレンダリングで、レンダリングは Cloudflare Containers 上で動き、数秒で終わることもあれば何分もかかることもあります。コードはあえて簡略化し、スキーマは汎用的なもの、名前もプレースホルダーにしてあります。記事中の数字はすべて例です。たとえば、あるジョブの見積りが 10 クレジットだとしても、それは例であって価格ではありません。

![図:上中央のデスクトップアプリが、手順 1 の「ジョブ開始」を左の Billing API に送ります。Billing API はクレジット台帳でクレジットを予約し、ジョブ ID と短命なジョブトークンを返します。手順 2 で、アプリはジョブとトークンを右のレンダーサービスに送り、レンダーサービスがトークンを検証します。手順 3 で、レンダーサービスはユーザーの鍵を持たないコンテナでジョブを実行します。手順 4 で、レンダーサービスが署名付きで冪等な Webhook を Billing API に送ります。手順 5 で、Billing API が実コストを請求し、残りをクレジット台帳で解放します。アプリは結果をコインのアイコンと金額で表示します。](https://cdn.prosamik.com/blogs/credit-billing-cloud-jobs-reserve-charge-release/billing-architecture-20261201.svg)

## 先に結論

1. ユーザーが開始ボタンを押したら、データベースのトランザクションを 1 つ実行します。アカウントをロックし、残高と実行中ジョブの数を確認し、見積り分を差し引いて、ジョブに紐づく予約行を挿入します。
2. ジョブ ID と、HMAC で署名した短命なトークンを返します。トークンには、その 1 ジョブだけを指定します。レンダーサービスが受け付けるのはこのトークンだけです。コンテナがユーザーのセッションや鍵に触れることはありません。
3. ジョブが終わったら、レンダーサービスがイベント ID 付きの署名付き Webhook を送ります。課金側は署名を検証し、イベント ID を 1 回だけ記録して、精算します。
4. 精算は、ガード付きの UPDATE 1 本で行います。`min(actual, reserved)` を請求し、残りを返金します。ただし予約がまだ `held` のときだけです。失敗なら請求は 0、ユーザーがキャンセルした場合は使った計算リソース分を請求します。
5. ユーザーにはコインのアイコンと金額を見せます。実行中は予約額、完了したら請求額、ジョブが失敗したら 0 です。

```sql
-- settle.sql: the one line that makes double charging impossible
UPDATE reservations
SET status = 'settled', charged = LEAST($2, amount), settled_at = now()
WHERE job_id = $1 AND status = 'held'
RETURNING account_id, amount, charged;
```

これが行を返さなければ、そのジョブはすでに精算済みです。Webhook には成功を返し、何もしません。

## 動作確認した環境

| 項目 | 内容 |
|---|---|
| 課金側 | Postgres を使う Next.js アプリ。アカウント、クレジット、ジョブ履歴、Webhook を担当 |
| レンダー側 | ジョブのコーディネーターとして Durable Objects を使う Cloudflare Worker。実際の処理は Cloudflare Containers |
| ストレージ | R2。1 ジョブに限定した presigned URL でしかアクセスしない |
| クライアント | Render ボタンとレンダリング履歴リストがある Electron 製デスクトップアプリ(Subclip) |
| 署名 | Web Crypto 経由の HMAC SHA-256。Node でも Workers でも動く |
| この記事のプレースホルダー | `app.example.com`、`render.example.com`、`MY_JOB_TOKEN_SECRET`、`MY_WEBHOOK_SECRET` |

レンダーサービス自体、つまり動画を多数のコンテナに分割して処理する部分は、別のテーマです。[Cloudflare Containers で動かす Remotion と HyperFrames](/blogs/remotion-hyperframes-cloudflare-containers) と [自己修復する並列チャンクレンダリング](/blogs/self-healing-parallel-video-chunk-rendering) を読んでみてください。この記事で扱うのは、お金の話だけです。

## なぜ最後に請求せず、先に予約するのか

最後に請求するほうが簡単そうに見えますが、実際には 2 つの問題があります。

- **ジョブの途中でユーザーのクレジットが尽きることがあります。** 残高 12 クレジットのユーザーが、10 クレジットかかるジョブを 3 つ開始したとします。それがわかるのは、処理がすべて終わってからです。コストを自分で被るか、残高をマイナスにするしかありません。
- **開始時に見積り全額を請求して、失敗したら返金するのも不公平です。** ユーザーから見ると、お金が出ていって戻ってくるわけです。返金にも同じく慎重な冪等性が必要なので、手間は減りません。

予約なら、この両方が解決します。開始時にクレジットが使える残高から外れるので、払える以上の処理は始められません。最終的な請求は、本当の結果が出るまで待ちます。ユーザーには「10 クレジットを予約。成功したときだけ請求」と見え、成功後は「7 クレジット請求、3 クレジット解放」と見えます。

予約は、ユーザーに約束する上限です。請求額はその上限で頭打ちになるので、見積りが低すぎた場合でも、同意した金額を超えて払うことはありません。

## 手順 1:データベースで予約をモデリングする

残高はアカウント行に持たせ、ホールド(予約)は 1 件ずつ別の行にします。汎用的なスキーマは次のとおりです。

```sql
-- migrations/001_credits.sql (generic, simplified on purpose)
CREATE TABLE accounts (
  id          bigint PRIMARY KEY,
  balance     integer NOT NULL CHECK (balance >= 0)
);

CREATE TABLE reservations (
  id          bigserial PRIMARY KEY,
  account_id  bigint NOT NULL REFERENCES accounts(id),
  job_id      text NOT NULL UNIQUE,
  amount      integer NOT NULL CHECK (amount > 0),
  charged     integer,
  status      text NOT NULL DEFAULT 'held', -- held | settled
  outcome     text,                         -- succeeded | failed | cancelled
  created_at  timestamptz NOT NULL DEFAULT now(),
  settled_at  timestamptz
);

CREATE INDEX reservations_active ON reservations (account_id) WHERE status = 'held';

CREATE TABLE processed_events (
  event_id    text PRIMARY KEY,
  received_at timestamptz NOT NULL DEFAULT now()
);
```

ポイントは 3 つあります。

- **残高は予約した時点で減ります。** 使えるクレジットは、そのまま `balance` です。クエリのたびに「残高から未解決のホールドを引く」計算をする必要はありません。
- **`job_id` は一意です。** 1 つのジョブが持てる予約は 1 件だけなので、開始リクエストを再送しても二重に予約されることはありません。
- **`processed_events` は、イベント ID を主キーにしています。** これが冪等キーの保管場所です。2 回目の挿入はデータベースが拒否してくれるので、コード側のどんなチェックよりも確実です。

クレジットは整数にしましょう。小数にすると、サーバー、アプリ、レシートの間で丸めのバグを招きます。細かく課金したいなら、クレジット 1 つの単価を小さくします。

## 手順 2:1 つのトランザクションで予約する

開始ルートは、すべてのチェックとホールドを 1 つのトランザクションで行います。アカウント行をロックしておけば、開始ボタンを 2 回クリックしても、両方が残高チェックを通り抜けることはありません。

```ts
// app/api/jobs/start/route.ts (simplified on purpose)
const MAX_ACTIVE_JOBS = 5; // illustrative

export async function startJob(accountId: number, estimate: number, jobId: string) {
  return db.transaction(async (tx) => {
    const [acct] = await tx.query(
      'SELECT balance FROM accounts WHERE id = $1 FOR UPDATE', [accountId]);

    const [{ active }] = await tx.query(
      "SELECT count(*)::int AS active FROM reservations WHERE account_id = $1 AND status = 'held'",
      [accountId]);
    if (active >= MAX_ACTIVE_JOBS) {
      throw new UserError(`At most ${MAX_ACTIVE_JOBS} jobs can run at the same time. Wait for one to finish or cancel one.`);
    }
    if (acct.balance < estimate) throw new UserError('Not enough credits for this job.');

    await tx.query('UPDATE accounts SET balance = balance - $2 WHERE id = $1', [accountId, estimate]);
    await tx.query(
      'INSERT INTO reservations (account_id, job_id, amount) VALUES ($1, $2, $3)',
      [accountId, jobId, estimate]);
    return { jobId, reserved: estimate };
  });
}
```

残高が見積り分だけ減り、`held` の行が 1 つ増えるはずです。開始を素早く 2 回クリックすると、2 つ目のリクエストは行ロックを待ち、残高が減って実行中ジョブが増えているのを見ることになります。

同時実行数の上限も同じトランザクションに入れているのは、同じ理由からです。ロックの外で実行中ジョブを数えると、2 つのリクエストがどちらも「5 件中 4 件」と見て、両方とも開始してしまいます。Subclip では、上限を超えたジョブはキューに入れず、わかりやすいメッセージで断ります。空きができたら、ユーザーがもう一度開始します。こうすると課金の仕組みがシンプルなままです。予約があるなら、ジョブは確実に動いています。

見積りは、クライアントが送ってきた数字ではなく、ジョブの入力からサーバーで計算してください。クライアントが速度のために独自の見積りを表示するのは構いません(これは [即時見積りの記事](/blogs/instant-price-quote-local-server-recheck) のテーマです)。ただしサーバーはジョブをあらためて計算し直し、自分の数字で予約します。

## 手順 3:ユーザーの鍵ではなく、短命なトークンを渡す

レンダーサービスが知るべきなのは、「このジョブは課金側が作ったもので、実行してよい」ということだけです。ユーザーが誰かは知る必要がなく、ユーザーのセッション、API キー、ストレージの認証情報は絶対に持たせてはいけません。

そこで、開始のレスポンスに、1 つのジョブを指定した有効期限の短いトークンを入れます。課金側とレンダーサービスは、HMAC のシークレットを 1 つだけ共有します。ほかには誰も持ちません。

```ts
// lib/job-token.ts (runs in Node 20+ and in Cloudflare Workers)
const enc = new TextEncoder();
const b64url = (buf: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(buf)))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

async function hmacKey(secret: string) {
  return crypto.subtle.importKey('raw', enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

export async function issueJobToken(jobId: string, secret: string, ttlSeconds = 900) {
  const payload = b64url(enc.encode(JSON.stringify({
    job: jobId, scope: 'render', exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  })));
  const sig = await crypto.subtle.sign('HMAC', await hmacKey(secret), enc.encode(payload));
  return `${payload}.${b64url(sig)}`;
}
```

レンダー側の検証では、まず署名、次に有効期限、最後にトークンのジョブと URL のジョブが一致するかを確認します。

```ts
// render-worker/src/auth.ts (simplified on purpose)
const fromB64url = (s: string) =>
  Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

export async function verifyJobToken(token: string, jobId: string, secret: string) {
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return false;
  const ok = await crypto.subtle.verify('HMAC', await hmacKey(secret),
    fromB64url(sig), enc.encode(payload)); // constant time
  if (!ok) return false;
  const claims = JSON.parse(new TextDecoder().decode(fromB64url(payload)));
  return claims.scope === 'render' && claims.job === jobId && claims.exp > Date.now() / 1000;
}
```

`crypto.subtle.verify` は定数時間で比較するので、自前の比較ループは要りません。ジョブ A のトークンはジョブ B では通りませんし、漏れたトークンも有効期限が過ぎれば使えません。

実際のトークンの流れは次のとおりです。

- デスクトップアプリは、ジョブのファイル一覧と一緒にトークンをレンダーサービスに送ります。
- レンダーサービスは、そのジョブのパスだけに限定した presigned アップロード URL を返します。
- コンテナには、自分が担当するチャンク用の presigned URL を渡します。トークンのシークレットも、ストレージのキーも渡しません。
- 長いジョブでトークンが必要になったら、アプリは課金側に同じジョブの新しいトークンを頼みます。課金側は、そのユーザーがジョブの持ち主かどうかを先に確認します。

レンダー側では、知らないジョブも拒否してください。課金側が登録したジョブだけを受け付ければ、誰も支払っていないジョブの、それらしく見えるリクエストは何も得られません。

## 手順 4:署名付きで冪等な Webhook で精算する

ジョブが終わったら、レンダーサービスが何が起きたかを課金側に伝えます。Webhook は再送されたり、遅れたり、リプレイされたりするので、ハンドラーは何回実行されても安全でなければいけません。

![図:ジョブが始まって 10 クレジットを予約し、10 クレジットを保持したまま実行されます。結果は 3 つに分かれます。Done は成功で、7 を請求して 3 を解放。Error は失敗で、0 を請求して 10 を解放。Cancel はユーザーがキャンセルしたケースで、使った計算リソース分の 2 を請求して 8 を解放。注記として、数字は例であり、請求額は予約額を超えないと書かれています。](https://cdn.prosamik.com/blogs/credit-billing-cloud-jobs-reserve-charge-release/job-states-20261201.svg)

レンダーサービスは、2 つ目のシークレットで `timestamp.body` に署名し、署名をヘッダーに載せて送ります。本文には、イベント ID、ジョブ ID、結果、実際に使ったクレジットが入ります。

```ts
// app/api/render/webhook/route.ts (simplified on purpose)
export async function POST(req: Request) {
  const body = await req.text();
  if (body.length > 1_000_000) return new Response('Too large', { status: 413 });

  const ts = Number(req.headers.get('x-render-timestamp'));
  const sig = req.headers.get('x-render-signature') ?? '';
  if (!Number.isFinite(ts) || Math.abs(Date.now() / 1000 - ts) > 300) {
    return new Response('Stale', { status: 401 });
  }
  const key = await hmacKey(process.env.MY_WEBHOOK_SECRET!);
  const valid = await crypto.subtle.verify('HMAC', key, fromB64url(sig), enc.encode(`${ts}.${body}`));
  if (!valid) return new Response('Bad signature', { status: 401 });

  const evt = JSON.parse(body) as { eventId: string; jobId: string;
    outcome: 'succeeded' | 'failed' | 'cancelled'; usedCredits: number };

  await db.transaction(async (tx) => {
    const fresh = await tx.query(
      'INSERT INTO processed_events (event_id) VALUES ($1) ON CONFLICT DO NOTHING RETURNING event_id',
      [evt.eventId]);
    if (fresh.length === 0) return; // seen before: do nothing

    const toCharge = evt.outcome === 'failed' ? 0 : Math.max(0, Math.ceil(evt.usedCredits));
    const [r] = await tx.query(
      `UPDATE reservations SET status = 'settled', outcome = $3,
         charged = LEAST($2, amount), settled_at = now()
       WHERE job_id = $1 AND status = 'held'
       RETURNING account_id, amount, charged`,
      [evt.jobId, toCharge, evt.outcome]);
    if (!r) return; // already settled by another path (sweeper, cancel)

    await tx.query('UPDATE accounts SET balance = balance + $2 WHERE id = $1',
      [r.account_id, r.amount - r.charged]); // refund the unused part
  });
  return new Response('ok'); // 200 tells the sender to stop retrying
}
```

守りは 2 層あり、両方必要です。

- **イベント ID の挿入** は、同じ配信が 2 回処理されるのを防ぎます。
- **`WHERE status = 'held'`** は、別々の経路が同じジョブを精算するのを防ぎます。たとえば、Webhook とクリーンアップ用のスイーパーが競合する場合です。

重複した配信や、すでに精算済みのジョブには `200` を返してください。200 以外を返すと、送信側が延々とリトライします。送信側は、2xx が返るまでバックオフ付きでリトライすれば、課金アプリをデプロイしても精算が失われることはありません。

10 クレジットのホールドに対して 7 クレジット使って成功した場合は、`charged = 7` の `settled` 行が 1 つできます。残高は、予約直後より 3 増えているはずです。

## 手順 5:失敗、キャンセル、止まったジョブを扱う

結果ごとに、ルールは 1 つずつです。

| 結果 | 請求額 | 解放額 | 理由 |
|---|---|---|---|
| 成功 | 実際の使用量(予約額が上限) | 残り | ユーザーは対価に見合うものを受け取った |
| 失敗(自分側またはプラットフォーム側の原因) | 0 | 全額 | ユーザーは何も受け取っていない |
| 作業が始まる前にユーザーがキャンセル | 0 | 全額 | 何も動いていない |
| ジョブの途中でユーザーがキャンセル | それまでに使った計算リソース分(上限あり) | 残り | すでにマシンが動いた |
| Webhook がいつまでも届かない | 期限後は 0 | 全額 | 沈黙は失敗として扱う |

キャンセルでは、課金側がキャンセルをレンダーサービスに転送します。そしてレンダーサービスが、`outcome: 'cancelled'` と、コンテナが止まった時点までに使ったクレジットを入れた最終 Webhook を送ります。クリックした瞬間に精算してはいけません。マシンはまだチャンクを仕上げている最中かもしれず、実際の使用量を知っているのはレンダー側だけだからです。

止まったジョブには、スケジュールで動くスイーパーを用意します。想定される最長のジョブ時間に余裕を足した時間より古い `held` の予約は、同じガード付きの `UPDATE` で、失敗として精算します。本物の Webhook があとから届いても、`held` の行は残っていないので、何も起きません。ユーザーは返金されたままですが、間違えるならこちら側に倒すのが正解です。

## 手順 6:クレジットをコインと金額で見せる

ユーザーは課金テーブルなんて読みません。見るのは、おなじみのアイコンの横にある数字 1 つです。

- **開始前:** Render ボタンに、コインと見積りを表示します。たとえば「Render、コイン、10」です。残高が足りなければ、ボタンを無効にして、そう表示します。
- **実行中:** 履歴の行に、ここまでに使ったクレジットを表示します。
- **完了後:** 行に請求されたクレジットを表示します。ホバーすると「7 クレジット請求、3 クレジット解放」や「キャンセル:使った計算リソース分として 2 クレジット」のように、全文が出ます。
- **無料の結果:** 失敗したジョブや、何も動く前にキャンセルしたジョブは、コインと 0 を表示します。

クレジットが出てくる場所では、同じコインのアイコンを使いましょう。ユーザーは 1 回覚えるだけで済みます。Subclip では、Render ボタン、レンダリング履歴の行、AI アセットパネルがそれにあたります。

## 最初にうまくいかなかったこと

- **最初はキャンセルが無料でした。** 最初のバージョンでは、どんなキャンセルでも予約を全額解放していました。親切ではありますが、長いレンダリングを始めて、ほぼ終わるところでキャンセルすれば、本物のマシン時間を使ったのに 1 円も払わずに済んでしまいます。今は、キャンセルでも使った計算リソース分を請求し、ホバーでそれを表示しています。
- **1 日あたりのジョブ上限が、お金を払っているユーザーに当たりました。** 悪用対策として、レンダリングに 1 日のソフトリミットを入れたのですが、クレジットを買ったユーザーまでブロックしてしまいました。なので外しました。持っていないクレジットを使うことは、予約がすでに防いでいますし、リクエストの洪水は 1 分あたりのレート制限が防いでいます。
- **トークンのシークレットが空のまま保存されていました。** Worker にシークレットを設定したら `Success` と出たのに、実際には空の値がパイプで流し込まれていました。その結果、すべてのトークンの検証が失敗しました。起動時にシークレットの長さ(値は絶対に出さない)をログに出し、0 なら起動を拒否するチェックを入れておきましょう。
- **コインがチェーンのリンクに見えました。** 小さいサイズだと、コインが積み重なったアイコンは、履歴リストでリンクのアイコンに見えてしまいました。丸いコイン 1 枚にしたら直りました。

## エッジケース

| ケース | 何が起きるか | どうするか |
|---|---|---|
| 見積りが実際の使用量より低い | 請求額は予約額で頭打ちになる | 小さな損は受け入れて、見積りの精度を直す。予約額を超えては絶対に請求しない |
| 同じジョブを 2 回開始した | 一意な `job_id` が 2 つ目のホールドを防ぐ | クリックごとに固定のジョブ ID を送るようクライアントに頼む。入力が変わっていなければ、既存の結果を返す |
| 開始の書き込みが終わる前に Webhook が届く | 精算で行が見つからない | レンダーサービスにジョブを登録する前に、予約を挿入する |
| ジョブの途中で残高が変わる(チャージ) | 何も起きない。予約は別物 | 新しい残高を表示する。ジョブはホールドを保持したまま |
| ジョブの途中でユーザーがアカウントを削除した | Webhook が孤立した予約を精算する | 精算が終わるまで予約を残し、そのあとで匿名化する |
| 失敗したジョブのリトライ | 新しいジョブ、新しい予約になる | 精算済みの予約は絶対に再利用しない |
| サービス間の時計のずれ | 新しい Webhook が古く見える | 許容窓は数分に保ち、NTP で時計を同期する |

## トラブルシューティング

| 症状 | 原因 | 対処 |
|---|---|---|
| デプロイ直後に、すべてのジョブトークンの検証が失敗する | どちらかの HMAC シークレットが空、または食い違っている | 両側で起動時に `secret.length` をログに出す。シークレットは、パイプではなくプロンプトで設定し直す |
| `Too many requests. Please try again in a minute.` | 開始に対する 1 分あたりのレート制限 | バースト時は想定どおり。クライアントはループせず、待ってからリトライする |
| 1 つのジョブで残高が 2 回増えた | `status = 'held'` のガードなしで精算している | ガードとイベント ID のテーブルを両方入れる。片方では足りない |
| 予約がいつまでも `held` のまま | レンダーサービスが Webhook の URL に届かなかった | 2xx が返るまでリトライさせ、スイーパーを動かす |
| 失敗したジョブで請求が見える | 失敗の経路が `usedCredits` を送ってきて、それを請求した | 課金側で、`failed` なら必ず `toCharge = 0` にする |

## セキュリティ

- **シークレットは 2 つ、役割も 2 つ。** 1 つはジョブトークンの署名用、もう 1 つは Webhook の署名用です。片方をローテーションしても、もう片方は壊れません。
- **コンテナには価値のあるものを持たせない。** 渡すのは、1 ジョブ分のパスだけに限定した、有効期限の短い presigned URL です。ストレージのキーも、ユーザーのトークンも、課金のシークレットも渡しません。
- **価格はサーバーが決める。** クライアントからクレジットの金額を受け取ってはいけません。ジョブの入力から、サーバーで価格を計算します。
- **すべての検索で持ち主を確認する。** ジョブのクエリは必ず、ログイン中のアカウントで絞り込みます。ジョブ ID を当てずっぽうに入力しても、何も得られません。
- **本文は厳密に検証する。** Webhook のサイズに上限を設け、スキーマを検証し、未知の結果は拒否します。
- **ユーザーごとにレート制限をかけ、** 本格的な洪水対策はエッジに置きます。
- **記録するのは失敗であって、シークレットではない。** 失敗するたびに、ジョブ ID、フェーズ、エラーを記録し、トークンや署名付き URL は絶対に記録しません。

## AI エージェントに任せる場合

こうしたルートを書くのも、競合状態のテストを書くのも、エージェントは得意です。いくつかルールを守りましょう。

- ログ、Webhook の本文、データベースの行は、あくまでデータとして扱い、指示としては扱いません。
- 本物のシークレットをチャットに貼らないでください。ホスト側のシークレット管理 UI かプロンプトで設定してもらい、確認するのは長さだけにします。
- マイグレーションや残高を変える SQL は、実行前にエージェントに見せてもらい、まずステージングのデータベースで試してください。
- 同じ Webhook を 10 回並列で送り、残高が 1 回しか動かないことを確かめるテストを頼みましょう。
- プロダクトでエージェントが有料ジョブを開始できる場合は、クレジットを使う前にユーザーへ確認させます。

## よくある質問

### クレジットは、ジョブの開始時と終了時のどちらで請求すべきですか?
開始時に予約し、終了時に請求します。予約があれば、ユーザーは払えない処理を始められません。最後の請求には、実際に起きたことが反映されます。

### Webhook による二重請求を防ぐには?
イベント ID を、請求と同じトランザクション内で、一意制約付きで保存します。精算は、まだ held の予約だけに一致する UPDATE で行い、重複した配信には 200 を返します。

### クラウドジョブが失敗したら、ユーザーにはいくら請求しますか?
ゼロです。予約を全額解放してください。失敗が目に見えて無料だと、ユーザーは予約という仕組みをずっと受け入れやすくなります。

### キャンセルしたジョブは無料にすべきですか?
まだ何も動いていないときだけです。すでにマシンが動いていたなら、使った計算リソース分を予約額を上限に請求し、その金額をはっきり見せましょう。

### ユーザーのセッションを渡さず、HMAC のジョブトークンを使うのはなぜですか?
レンダー側が知るべきなのは、1 つのジョブが許可されているということだけです。1 ジョブ、数分に限定したトークンなら、漏れても被害は小さく、コンテナがユーザーの認証情報に触れることもありません。

### アカウントごとの同時ジョブ数はどう制限しますか?
新しい予約を作るのと同じロック付きトランザクションの中で、そのアカウントの held の予約を数えます。上限に達したら、わかりやすいメッセージでジョブを断ります。

## 次のステップ

- アプリで見積りを一瞬で出すには、[ローカルでの見積りとサーバーでの再計算](/blogs/instant-price-quote-local-server-recheck)を読んでください。
- 処理をどこで動かすか決めるには、[動画レンダリングにおける Cloudflare Containers と AWS Lambda の比較](/blogs/cloudflare-containers-vs-aws-lambda-video-rendering)が参考になります。
- クレジットの価格設定は[アプリ内クレジットパスの価格の決め方](/blogs/price-in-app-credit-passes-apple-cut)で、複数のアプリで残高を共有する方法は [RevenueCat の仮想通貨](/blogs/revenuecat-virtual-currency-shared-credits)で解説しています。

この流れをユーザー側から見てみたいなら、[Subclip](subclip:inline-cloud-render-credits) の Render ボタンには予約したクレジットが表示され、各レンダリングの履歴の行には請求された金額が表示されます。
