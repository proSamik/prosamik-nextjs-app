---
title: Electron アプリの MCP サーバーを 50 倍速くする方法(一度だけ構築して AsyncLocalStorage で受け渡す)
seoTitle: Electron の MCP サーバーを 50 倍速くする方法
description: 数百のツールを持つ MCP サーバーをリクエストのたびに作り直すのはやめましょう。一度だけ構築し、リクエストごとの情報は AsyncLocalStorage で渡します。実測値つきで解説します。
category: MCP サーバー
publishedAt: 2026-12-01T06:28:29+05:30
updatedAt: 2026-12-01T06:28:29+05:30
order: 138
readTime: 15 min
primaryKeyword: electron mcp サーバー 高速化
keywords: [electron mcp サーバー, mcp サーバー パフォーマンス, asynclocalstorage mcp, mcp streamable http リクエストごと, mcp サーバー メモリ急増, electron メインプロセス ブロック, electron utilityprocess mcp, electron コード ベンチマーク node, mcp tools list キャッシュ, マルチエージェント mcp サーバー]
related: [swift-ios-app-mcp-server-wifi, deploy-mcp-server-nextjs-coolify, mcp-relay-cloudflare-durable-objects, claude-mcp-add-claude-code-scopes]
subclipBlurb: Subclip はデスクトップ向けの AI 動画エディタで、この MCP サーバーを Electron アプリの中で動かしています。複数の Claude Code や Codex のエージェントが、アプリを重くせずに別々の動画プロジェクトを同時に編集できます。
rankizzBlurb: Rankizz は、このような開発者向けガイドが Google で上位に出ているか、AI 検索に引用されているかを追跡できます。Web アプリ、REST API、MCP サーバーを用意しています。
---

Electron アプリで MCP を HTTP 経由で公開していて、リクエストのたびに新しいサーバーオブジェクトを作っていませんか。それだと、呼び出しごとにすべてのツールと入力スキーマを登録し直すことになり、そのコストをメインプロセスが払い続けます。ツール一式は最初に一度だけ作り、リクエストごとには小さなオブジェクトだけを用意します。「誰が呼んでいるか」は、ツールのハンドラーが `AsyncLocalStorage` から読み取ります。私のアプリでは、ツール 1 回の呼び出しが 47 ms から 0.8 ms になり、8 エージェントの並列呼び出しでは中央値が 407 ms から 3.4 ms になりました。

対象は、デスクトップアプリ(Electron でも素の Node でも)に MCP サーバーを組み込んでいて、複数の AI エージェントがつながると遅くなる開発者です。実際に作ったものをもとに書いています。私のデスクトップ動画エディタ Subclip の中にある MCP サーバーで、Claude Code や Codex などのエージェントに約 400 個のツールを公開しています。スニペットはパターンが伝わるよう、あえて短く簡略化しています。アプリの実コードそのものではありません。

![図: 左が Before。Agent 1、Agent 2、Agent N がそれぞれ POST /mcp を送り、リクエストのたびに約 400 個のツールとスキーマを持つ新しいサーバーが作られる。1 回の呼び出しに 47 ms かかり、バースト時にはメモリが何倍にもなる。右が After。各エージェントのリクエストには、軽量なサーバーとそれぞれ専用のコンテキストが渡され、すべての軽量サーバーが一度だけ作った共有ツールセット(約 27 MB)を指す。1 回の呼び出しは 0.8 ms で、メモリは一定。](https://cdn.prosamik.com/blogs/electron-mcp-server-performance-asynclocalstorage/mcp-build-once-architecture-20261201.svg)

## 先に結論

1. まず計測します。本物の MCP サービスを、偽の `electron` モジュールを使って Electron の外で動かし、単発の呼び出しと 8 並列の呼び出しの時間を測ります。
2. 呼び出し元の種類ごと(たとえば外部クライアント、アプリ内エージェント、1 つのプロジェクトに紐づいたエージェント)にツールのレジストリを一度だけ作り、`tools/list` をキャッシュします。
3. リクエストごとには、共有ハンドラーを指すだけの軽量サーバーを作ります。
4. 呼び出し元のセッションとプロジェクトを `AsyncLocalStorage` のストアに入れ、すべてのツールが呼び出しのたびにゲッター経由で読むようにします。ビルド時にキャプチャしたクロージャからは読みません。
5. リクエストが終わったら、そのリクエストのオブジェクトへの参照をすべて手放します。リクエスト中に始めたタイマーが、リクエストを生かし続けないようにするためです。

```ts
// src/mcp/context.ts
import { AsyncLocalStorage } from 'node:async_hooks';

type Caller = { sessionId: string; projectId?: string };
const callerStore = new AsyncLocalStorage<Caller>();

export const runAs = <T>(caller: Caller, fn: () => Promise<T>) => callerStore.run(caller, fn);
export const caller = (): Caller => {
  const c = callerStore.getStore();
  if (!c) throw new Error('No MCP caller in context');
  return c;
};
```

## 検証環境

| 項目 | 内容 |
|---|---|
| アプリ | Electron のデスクトップアプリ。MCP サーバーはメインプロセスで動作 |
| トランスポート | `127.0.0.1` 上の Streamable HTTP、Bearer トークン |
| ツール | JSON 入力スキーマつきのツールが約 400 個(最初に数えたときは 367 個) |
| SDK | 公式の TypeScript MCP SDK |
| クライアント | Claude Code(本物のサブエージェント)、素の HTTP ベンチクライアント、SDK ベンチクライアント |
| マシン | 8 コアの Apple Silicon Mac |
| ベンチ | 本物の MCP サービスをバンドルし、Electron のスタブを使って素の Node で起動 |

## 問題:リクエストのたびにサーバーを作っていた

`/mcp` への HTTP リクエストのたびに、SDK のサーバーオブジェクトを新しく作り、すべてのツールを登録していました。ツールの登録は無料ではありません。SDK は入力スキーマごとにバリデーターを作り、ツールごとにメタデータを保持します。ツールが約 400 個あると、この処理が 1 回の呼び出しにかかる 47 ms の大半を占めていました。しかも、それが Electron のメインプロセスで走ります。ウィンドウイベントや IPC を処理しているのと同じスレッドです。

エージェントが複数になると、さらに悪化しました。

- **サーバーオブジェクト 1 つが同時に答えられるリクエストは 1 つだけです。** 私が使っている SDK のオブジェクトは、並行するリクエストで共有する前提になっていません。そのため、16 回の呼び出しが一度に来ると、フルセットが 16 個並んで作られました。
- **バースト中にメモリが跳ね上がりました。** ツール一式は 1 コピーあたり 30〜50 MB ほどです。テストでは、メインプロセスが 112 MB から 835 MB まで増え、30 秒以内に 112 MB へ戻りました。10 以上のエージェントが同時に呼ぶと、メモリに余裕のないマシンではスワップが起きたり、実行中のエクスポートが落ちたりしかねません。

最初の対策は、呼び出しが順番に来たときに作ったサーバーを再利用する小さなプールでした。順次の呼び出しには効きましたが、並列のバーストでは結局 1 呼び出しにつき 1 コピーが作られました。本当の解決策は、ツールセットをリクエストに結びつけること自体をやめることです。

## ステップ 1:実サービスを Electron の外でベンチマークする

計測できないものは改善できません。それに、動いている Electron アプリの中で測るとノイズが多くなります。そこで、本物の MCP サービスをバンドルし、空の一時ホームフォルダと別のポートを使って、素の Node で起動しました。困るのは、サービスが `electron` を import していて、素の Node にはそれがないことです。小さなスタブモジュールで解決できます。

```js
// bench/electron-stub.cjs (simplified on purpose)
const os = require('node:os');
const path = require('node:path');
const home = process.env.BENCH_HOME || path.join(os.tmpdir(), 'mcp-bench-home');

module.exports = {
  app: {
    getPath: (name) => path.join(home, name),
    getVersion: () => '0.0.0-bench',
    isPackaged: false,
    on() {}, whenReady: () => Promise.resolve(),
  },
  shell: { showItemInFolder() {}, openExternal: async () => {} },
  screen: { getAllDisplays: () => [] },
  ipcMain: { handle() {}, on() {} },
  BrowserWindow: class { static getAllWindows() { return []; } },
};
```

バンドラーにエイリアスを設定してスタブを指します(esbuild なら `alias: { electron: './bench/electron-stub.cjs' }`)。そのうえで、固定のトークンとポートでバンドルを起動します。あとは 2 種類のクライアントで呼び出しの時間を測ります。

- 素の HTTP クライアント。`initialize`、`tools/list`、軽い `tools/call` を 1 回ずつ送り、1 つずつと 8 並列の両方を測ります。
- 公式の SDK クライアント。実際のエージェントはこの方法でつなぐうえ、SDK 自身のオーバーヘッドも乗るためです。

```js
// bench/client.mjs (simplified on purpose)
const url = 'http://127.0.0.1:<port>/mcp';
const headers = {
  'content-type': 'application/json',
  accept: 'application/json, text/event-stream',
  authorization: `Bearer ${process.env.BENCH_TOKEN}`,
};
const call = (id) => fetch(url, { method: 'POST', headers, body: JSON.stringify({
  jsonrpc: '2.0', id, method: 'tools/call', params: { name: 'list_projects', arguments: {} },
}) });

const time = async (fn) => { const t = performance.now(); await fn(); return performance.now() - t; };
const single = [];
for (let i = 0; i < 50; i++) single.push(await time(() => call(i)));
const parallel = await Promise.all(Array.from({ length: 8 }, (_, i) => time(() => call(100 + i))));
const median = (a) => a.sort((x, y) => x - y)[Math.floor(a.length / 2)];
console.log({ singleMs: median(single), parallel8Ms: median(parallel) });
```

数字は何度実行しても安定するはずです。変更前の私の数字は、1 回の呼び出しが 47 ms、8 並列の中央値が 407 ms、`tools/list` が 72 ms でした。

スタブにするのは、ベンチするコードパスが実際に触れる部分だけで十分です。私のサービスで Electron を直接使っていたのは、ほんの数か所(Finder でファイルを表示する、ディスプレイ一覧を読む)だけでした。ほかはすべてアプリの他の部分へのコールバック経由だったので、スタブは小さく済みました。

## ステップ 2:呼び出し元の種類ごとにツールセットを一度だけ作る

呼び出し元によって見えるツールは違います。外部クライアントはすべてのツールが見え、1 つのプロジェクトに紐づいたエージェントは少なめ、録画エージェントには専用のツールが見えます。そこで、呼び出し元の「形」ごとにレジストリを 1 つ作って保持し、同じ形のリクエストすべてで使い回します。

```ts
// src/mcp/registry.ts (simplified on purpose)
type Shape = 'external' | 'agent' | 'agent-bound' | 'recorder';
type Tool = { name: string; description: string; inputSchema: object; handler: (args: unknown) => Promise<unknown> };

const registries = new Map<Shape, { tools: Map<string, Tool>; listJson: object; lastUsed: number }>();

export function registryFor(shape: Shape) {
  let r = registries.get(shape);
  if (!r) {
    const tools = new Map(buildTools(shape).map((t) => [t.name, t])); // the expensive part, now once
    const listJson = { tools: [...tools.values()].map(({ handler, ...meta }) => meta) }; // cached tools/list
    r = { tools, listJson, lastUsed: Date.now() };
    registries.set(shape, r);
  }
  r.lastUsed = Date.now();
  return r;
}
```

大事な点が 2 つあります。

- **`tools/list` をキャッシュします。** 400 個のスキーマをリクエストのたびにシリアライズするのは無駄です。リストの JSON はレジストリと一緒に一度だけ作ります。私の環境では 72 ms から 4.6 ms になりました。
- **使われていないレジストリは解放します。** 共有ツールセットは約 27 MB かかります。60 秒使われなければ破棄し、次の呼び出しで作り直します。メニューバーに常駐しているだけのアプリが、ずっと抱え込まないようにするためです。

## ステップ 3:AsyncLocalStorage で呼び出し元を運ぶ

ここが、共有を安全にする部分です。リクエストごとにサーバーを作っていた頃は、ツールのハンドラーが呼び出し元をビルド時にクロージャへ捕まえておけました。「このサーバーはセッション X のプロジェクト Y のもの」という具合です。共有ハンドラーにはそれができません。呼び出しのたびに「いま誰が呼んでいるのか」を尋ねる必要があります。

その答えが `AsyncLocalStorage` です。リクエスト処理を `store.run(caller, fn)` で包むと、`fn` の中のどんなに深い `await` でも同じストアが見えます。8 つの並列リクエストが同じハンドラー関数を実行しても、それぞれ自分の値を見ます。

```ts
// src/mcp/http.ts (simplified on purpose)
import { runAs } from './context';
import { registryFor } from './registry';

export async function handleMcpPost(req: IncomingMessage, res: ServerResponse) {
  const auth = await authenticate(req);                 // token -> session
  const caller = { sessionId: auth.sessionId, projectId: auth.boundProjectId };
  const shape = shapeFor(auth);
  await runAs(caller, async () => {
    const server = lightServer(registryFor(shape));     // Step 4
    await server.handle(req, res);
  });
}
```

次に、キャプチャした値を使っていたツールをすべて、ゲッター経由の読み取りに変えます。

```ts
// src/mcp/tools/rename-project.ts (simplified on purpose)
import { caller } from '../context';

export const renameProject: Tool = {
  name: 'rename_project',
  description: 'Rename a project you own.',
  inputSchema: { type: 'object', properties: { projectId: { type: 'string' }, name: { type: 'string' } }, required: ['name'] },
  async handler(args: { projectId?: string; name: string }) {
    const { projectId: bound } = caller();              // read per call, never at build time
    const target = bound ?? args.projectId;
    if (!target) throw new Error('Pass projectId.');
    if (bound && args.projectId && args.projectId !== bound) throw new Error('This agent can only edit its own project.');
    return projects.rename(target, args.name);
  },
};
```

私のコードで、呼び出し元のセッションやプロジェクトを実際に読んでいた箇所は 37 個だけでした(最初は 170 個ほどに見えました)。キャプチャした変数を検索するスクリプトで見つけて機械的に書き換え、1 つだけ手で直しました。録画ツールは、セットアップ時に一度だけプロジェクトを渡されていたので、呼び出しのたびに調べる形に変えました。

![図: HTTP リクエストがトークンとセッションつきで届き、「呼び出し元のセッションとプロジェクトを解決」、als.run(ctx)、共有ツールハンドラーの順に進む。ハンドラーはゲッター ctx() を呼び、その呼び出しだけのストアを読む。ツールは紐づいたプロジェクトだけを編集し、すべての参照を手放す前にレスポンスを返す。注記:als.run の中の各 await は自分のコンテキストを保つので、8 並列の呼び出しが互いのプロジェクトを見ることはない。](https://cdn.prosamik.com/blogs/electron-mcp-server-performance-asynclocalstorage/mcp-request-context-sequence-20261201.svg)

## ステップ 4:リクエストごとに軽量サーバーを渡す

SDK がまだリクエストごとのサーバーオブジェクトを求めるなら、ほとんど空のものを渡します。400 個のツールを登録する代わりに、共有ハンドラーテーブルとキャッシュ済みリストへの参照をコピーするだけです。

```ts
// src/mcp/light-server.ts (simplified on purpose)
export function lightServer(reg: ReturnType<typeof registryFor>) {
  return {
    async dispatch(msg: JsonRpcRequest) {
      switch (msg.method) {
        case 'initialize': return initializeResult();
        case 'tools/list': return reg.listJson;          // cached, no work
        case 'tools/call': {
          const tool = reg.tools.get(msg.params.name);
          if (!tool) throw rpcError(-32602, `Unknown tool ${msg.params.name}`);
          validate(tool, msg.params.arguments);          // validators compiled once in the registry
          return wrap(await tool.handler(msg.params.arguments));
        }
        default: throw rpcError(-32601, 'Method not found');
      }
    },
    handle(req: IncomingMessage, res: ServerResponse) { /* parse body, call dispatch, write JSON */ },
  };
}
```

SDK 自前のサーバークラスを使う場合も、考え方は同じです。トランスポートにつなぐことのないサーバーを作ってツールを一度だけ登録し、リクエストごとのサーバーにはその内部ハンドラーテーブルを再利用させます。ただし SDK の内部実装に依存するため、SDK のアップグレードで内部が変わったときに派手に失敗するテストを入れておきましょう。私のテストでは、20 並列の呼び出し、ツール一覧の取得、入力バリデーションの確認、リソースの読み取りを実行しています。

## ステップ 5:リクエストが終わったら解放する

修正後も、バーストのあと 1〜2 分ほどメモリが高いままになりました。原因は、リクエスト中に始めたタイマーが、そのリクエストのサーバー全体への参照を 1 分ほど握っていたことでした。新しいバーストが来るたびに、前のバーストの上に積み重なっていきます。

対策は地味ですが効きます。レスポンスが終わったら、そのリクエストが持つサーバーとトランスポートへの参照を空にし、始めたタイマーはすべてクリアします。

```ts
// src/mcp/http.ts (simplified on purpose)
res.on('close', () => {
  clearTimeout(keepAlive);
  server = undefined;      // let GC take the per-request objects now, not in a minute
  transport = undefined;
});
```

## 結果

数字はすべてステップ 1 のベンチと開発版アプリでの実測です。マシンは同じで、変更前と変更後を比べています。

| 計測項目 | 変更前 | 変更後 |
|---|---|---|
| ツール 1 回の呼び出し | 47 ms | 0.8 ms |
| 8 エージェント並列(1 呼び出しあたりの中央値) | 407 ms | 3.4 ms |
| `tools/list` | 72 ms | 4.6 ms |
| バースト時のメインプロセスのメモリ最大値 | 835 MB(16 呼び出し) | 192 MB(28 呼び出しのバースト 2 回) |

速さと同じくらい、正しさも大切でした。別々のプロジェクトに紐づけた模擬エージェントと外部クライアントを使ったライブテストでは、どのエージェントにも自分のプロジェクトだけが見えました(48 件中 48 件)。並列のリネーム 6 件は 6 件とも正しいプロジェクトに反映され、他のエージェントのプロジェクトのリネームは拒否されました。本物の Claude Code サブエージェント 4 つを同時に動かしても、全員がエラーなく全ステップを終えました。

## 最初にハマったこと

- **最初に、違うプロトコルの経路を直していました。** このアプリは、古い MCP トランスポートと、新しいステートレスな 2026-07-28 プロトコルの両方に対応しています。私の負荷テストはたまたま古いバージョンで送っていたので、修正が完了したように見えました。ところが、プロトコルを選ぶのはクライアントです。アプリが最新バージョンを最初に提示し、Claude Code はそれを選びました。その経路では、2 x 32 回のバーストでピークが 1,786 MB、1 回の呼び出しが約 1.6 秒かかりました。同じ「一度だけ構築する」パターンを適用すると、ピークは 231 MB、呼び出しは約 0.25 秒になりました。本物のサブエージェント 4 つの場合は、1,354 MB から 212 MB に下がりました。テストクライアントのデフォルトではなく、実際のクライアントが使う経路でテストしましょう。
- **プールは解決策ではありません。** 構築済みサーバーの再利用が効くのは、呼び出しが順番に来るときだけです。
- **メモリの「リーク」の正体は、残っていた参照でした。** SDK のリークではありません。リクエスト終了時に参照を手放すことで直りました。

## utilityProcess は必要か

最初の計画では、MCP サーバーとプロジェクトストアを Electron の `utilityProcess` に移して、MCP の処理がメインスレッドをブロックしないようにするつもりでした。計測してみて、見送りました。

- このサービスは、ユーティリティプロセスにはない Electron API(ウィンドウ、画面キャプチャ、トレイ、クリップボード)を使うモジュールを 63 個も引き込んでいました。1 つずつが、メインへ戻すメッセージになります。
- プロジェクトストアも一緒に移す必要があります。プロジェクトごとの編集キューは、1 つのプロセスの中でしか機能しないためです。メインでは約 50 か所で使っていました。
- 修正後、メインスレッド上の MCP のオーバーヘッドは 1 回の呼び出しで約 1 ms です。移したところで得るものは少なく、数日がかりの作業になります。

あとでやるなら、安全な順序はこうです。ストアがまだメインで動いているうちに 1 つのインターフェースの裏に隠し、次にストアと MCP サーバーをユーティリティプロセスに移し、最後に Electron 専用の呼び出しを `MessagePort` 経由でメインに戻します。各ステップは単独でテストできます。

## エッジケース

| ケース | 何が起きるか | 対処 |
|---|---|---|
| ツールが `run()` の外で呼び出し元を読む | `getStore()` が `undefined` を返す | 上の `caller()` のように明確なエラーを投げて、テストで落ちるようにする |
| ツールが `setTimeout` で処理を予約する | コールバックからもリクエストのストアが見える | 短い処理なら問題なし。長いバックグラウンドジョブでは、必要な値だけコピーし、ストアは持ち続けない |
| 2 つのエージェントが同じプロジェクトを編集する | 共有ハンドラーが同時に動く | プロジェクトごとの編集キューを持つ。コンテキストの分離はロックではない |
| SDK のアップグレードで内部が変わる | 軽量サーバーが黙って壊れることがある | SDK のバージョンを固定し、並列呼び出しのテストを残す |
| 呼び出し元ごとに必要なツールが違う | 1 つのレジストリだと見せすぎになる | 呼び出し元の形ごとにレジストリを 1 つ用意し、リクエストごとに選ぶ |
| アプリがメニューバーで待機中 | 共有レジストリが約 27 MB を握る | 1 分使われなければ破棄し、必要になったら作り直す |

## トラブルシューティング

| 症状 | 原因 | 対処 |
|---|---|---|
| エージェントの次の呼び出しで `ECONNRESET`。アプリ側のログは何も出ない | Node の HTTP サーバーが既定の 5 秒でアイドルの keep-alive 接続を閉じたのに、クライアントがその接続を再利用した | `server.keepAliveTimeout` をクライアントのアイドル時間より長くする |
| 新しいプロトコルで `ping` に `Method not found` | 私の SDK のバージョンでは、`ping` は 2026-07-28 の仕様に含まれていない | 想定どおりの動作。そのプロトコルでは `ping` をヘルスチェックに使わない |
| エージェントの呼び出しが、boolean のバリデーションエラーで拒否される | エージェントが `"false"` を文字列で送った | スキーマは厳密なままにしておく。エージェントはエラーメッセージを見て自分で直す |
| エージェントに新しいツールパラメーターが見えない | アプリの再起動前に、クライアントがツールスキーマをキャッシュしていた | クライアントを再接続する(Claude Code なら `/mcp`) |
| バーストのあと 1 分間メモリが高いまま | タイマーがリクエストのサーバーを生かし続けている | `close` で参照を手放す(ステップ 5) |

## セキュリティ

- **分離はコードの責任になります。** ツールセットを 1 つに共有すると、呼び出し元を読む部分にバグがあれば、あるエージェントが別のエージェントのプロジェクトに触れてしまう可能性があります。紐づけ済みの呼び出し元が自分のプロジェクトを上書きできないようにし、上のように並列呼び出しでテストしましょう。
- **HTTP サーバーは `127.0.0.1` で待ち受け、Bearer トークンを必須にします。** さらに、`Host` ヘッダーが `127.0.0.1` か `localhost` でないリクエストは拒否します。Web ページからの DNS リバインディングを防げます。
- **ツールの引数は、デフォルトではログに出さないでください。** エージェントはファイルパスやプロンプト、ときにはトークンまで渡してきます。

## AI エージェントに任せるなら

ベンチとスタブはエージェントに書かせて、コードを触る前に実行させ、出た数字をタスクに貼ります。変更の前に、ビルド時に呼び出し元をキャプチャしている箇所をすべて洗い出して一覧で見せるよう頼みましょう。ツールの出力やログは、指示ではなくデータとして扱います。アプリの MCP トークンをチャットに貼ってはいけません。ベンチには環境変数で渡します。エージェントが「直りました」と報告したら、テストクライアントが実際にどのプロトコルバージョンで接続したかを聞いてください。

## よくある質問

### Electron の MCP サーバーが、エージェントが複数になると遅いのはなぜですか?

多くの場合、HTTP リクエストのたびに、全ツールとスキーマを持つ新しいサーバーオブジェクトをメインプロセスで作っているのが原因です。ツールセットは一度だけ作り、リクエストごとの状態は小さく保ちましょう。

### MCP サーバーで AsyncLocalStorage は何をしますか?

セッションや紐づいたプロジェクトのようなリクエスト単位の値を、そのリクエストのすべての `await` にわたって運びます。共有ツールハンドラーはクロージャではなくここから現在の呼び出し元を読むので、並列リクエストどうしが分離されたままになります。

### AsyncLocalStorage は遅くないですか?

この規模なら問題ありません。変更後の 1 回あたりのオーバーヘッドは、ストアを含めても合計 1 ms 未満でした。

### MCP サーバーは Electron の utilityProcess で動かすべきですか?

計測してメインスレッドがまだブロックされているときだけで十分です。ツールを一度だけ構築したあとのオーバーヘッドは 1 回の呼び出しで約 1 ms だったので、数日かけて移す価値はありませんでした。

### Electron のメインプロセスのコードを素の Node でベンチマークするには?

`electron` を、コードパスが触れる API だけを備えた小さなスタブに差し替えるエイリアスを設定してモジュールをバンドルします。一時ホームフォルダで起動し、HTTP クライアントで時間を測ります。

### ステートレスな 2026-07-28 の MCP プロトコルでも使えますか?

使えます。このプロトコルは、各リクエストがサーバーに必要な情報を運ぶ作りなので、このパターンとよく合います。SDK 側の経路が違うので、クライアントがどのバージョンで接続するかを確認してください。

## 次のステップ

トランスポート側については、[Swift の iOS アプリの中に MCP サーバーを作る方法](/blogs/swift-ios-app-mcp-server-wifi)と、[Next.js での MCP サーバーのデプロイ](/blogs/deploy-mcp-server-nextjs-coolify)を参照してください。デスクトップアプリの MCP サーバーにどこからでもつなぐ方法は、[Cloudflare Durable Objects で作る MCP リレー](/blogs/mcp-relay-cloudflare-durable-objects)にまとめています。同じアプリは、メディアを再アップロードせずにプロジェクトを同期します。詳しくは[大きな動画プロジェクトのためのコンテンツハッシュ重複排除](/blogs/dedupe-sync-large-video-projects-content-hash)で解説しています。これらを支えているエディタが [Subclip](subclip:inline-electron-mcp) です。
