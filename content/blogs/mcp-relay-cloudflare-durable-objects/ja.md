---
title: Cloudflare Durable Objects でデバイス上の MCP サーバー向けクラウドリレーを設計する方法
seoTitle: Cloudflare Durable Objects で作る MCP リレーの設計方法
description: スマホアプリ内の MCP サーバーへ外出先から届くようにする設計案です。デバイスごとに Durable Object を 1 つ置き、外向き WebSocket と OAuth 2.1 で Claude と ChatGPT をつなぎます。
category: MCP サーバー
publishedAt: 2026-12-01T02:11:55+05:30
updatedAt: 2026-12-01T02:11:55+05:30
order: 90
readTime: 15 min
primaryKeyword: MCP リレー Durable Objects
keywords: [mcp リレー, cloudflare durable objects mcp, リモート mcp サーバー, websocket hibernation durable object, mcp oauth 2.1, chatgpt mcp コネクタ, claude カスタムコネクタ, iphone mcp 外出先, デバイス websocket リレー]
related: [swift-ios-app-mcp-server-wifi, deploy-mcp-server-nextjs-coolify, run-claude-code-remotely-mcp-cloudflare-tunnel, ai-agent-control-cloudflare-wrangler]
subclipBlurb: Subclip の AI Video Editor は、すでに Wi-Fi 内で MCP を公開しています。このリレーが入れば、Claude や ChatGPT から外出先でも、スマホ上のプロジェクトを編集できるようになる予定です。
rankizzBlurb: Rankizz は、こうしたアーキテクチャや MCP の解説記事が Google で上位に出ているか、AI 検索に引用されているかを追跡します。Web アプリ、REST API、MCP サーバーが使えます。
---

Claude、ChatGPT、Codex から、スマホアプリの中で動く MCP サーバーへ外出先からも届くようにするには、クラウドにリレーを置きます。各デバイスが Cloudflare Worker へ外向きの WebSocket をつなぎ、デバイスごとに 1 つの Durable Object がそのソケットを保持します。エージェントは通常の HTTPS の MCP エンドポイントを呼び、Worker が正しいデバイスへ転送します。スマホ側がインターネットに向けて待ち受けることはありません。

**これは計画であり、出荷済みのシステムではありません。** [iPhone アプリ内のローカル Wi-Fi MCP サーバー](/blogs/swift-ios-app-mcp-server-wifi)を作ったあと、Subclip の AI Video Editor 向けに書いた設計です。ローカルサーバーは実装済みで、4 つのクライアントで動作確認しています。この記事のリレーはまだ何もデプロイしておらず、コードブロックはどれも「スケッチ」です。一部だけを抜き出した未テストのコードで、名前も汎用的なものにしてあります。実装が進んだら、変わった点をこの記事に反映します。

![図:上段に 4 種類の AI エージェント(OAuth 2.1 を使う Claude、claude.ai、ChatGPT のコネクタと、個人トークンを使う Claude Code、Codex、Cursor、スクリプト)が並び、MCP Streamable HTTP で Cloudflare Worker を呼び出す。Worker は認可サーバーでトークンを検証し、プランを確認して、デバイスごとに 1 つの DeviceRelay Durable Object(iPhone、iPad、Mac)へ振り分ける。振り分け先は、ユーザーとデバイスの idFromName で決まる。各 Durable Object は、デバイスが外向きに開いたハイバネーション対応の WebSocket を保持する。デバイスは外向きにしか接続しない。](https://cdn.prosamik.com/blogs/mcp-relay-cloudflare-durable-objects/relay-architecture-20261201.webp)

## そもそも、なぜリレーが必要なのか

ローカルサーバーは `http://<phone-ip>:48081/mcp` で応答します。同じ Wi-Fi 上のパソコン以外から使おうとすると、このアドレスには 3 つの問題があります。

- **Web 版のエージェントからは届きません。** Claude のカスタムコネクタも ChatGPT のコネクタもクラウド上で動くので、公開された HTTPS の URL が必要です。実際には OAuth のフローも求められます。
- **スマホはインターネットからの接続を受けられません。** 家庭用ルーターやキャリアの NAT の内側にいて、アドレスも変わります。ユーザーのルーターのポートを開けさせるのは、プロダクトとして成立しません。
- **ローカルのトークンは「全部許可か、全部なし」です。** トークンはスマホ 1 台につき 1 つで、どのアプリが使っているかも記録されません。無効にすると、すべてのクライアントが止まります。

リレーを置けば、この 3 つがまとめて解決します。デバイスが外へ接続し、エージェントが外から入ってきて、リレーが両者を引き合わせます。認証もコネクタごとにきちんと管理できます。

## 先に結論

1. `mcp.example.com` のようなドメインで Cloudflare Worker を動かし、MCP 用の OAuth リソースサーバーとして機能させます。
2. デバイスごとに `idFromName("<userId>:<deviceId>")` で Durable Object を 1 つ作ります。ソケットはハイバネーション API で保持するので、アイドル中のソケットはほとんどコストがかかりません。
3. アプリを開いている間、デバイスは認証サーバーから短命の署名付きチケットをもらい、`wss://mcp.example.com/devices/connect?ticket=...` へ接続します。
4. エージェントが `tools/call` を送ると、Worker がトークンとプランを確認し、Durable Object が JSON-RPC メッセージをソケット経由でデバイスへ転送します。同じ `id` でデバイスが返信したら、エージェントのリクエストに応答します。
5. Claude と ChatGPT のコネクタには OAuth 2.1、CLI には個人トークンを使います。デバイスがオフラインのときは、分かりやすいエラーメッセージを返します。

## 現状:できていること、計画していること

| 内容 | 状況 |
|---|---|
| iPhone アプリ内の MCP サーバー(Streamable HTTP、50 個のツール、Bearer トークン) | 実装済み。Wi-Fi 上で Claude Code、Codex、Cursor、Grok から動作確認済み |
| クライアント別のセットアップとトークン再発行ができる設定画面 | 実装済み |
| 既存のアカウントシステムによるデバイスのサインイン | 実装済み(メールコード。Apple と Google は対応中) |
| Worker、DeviceRelay Durable Object、デバイスチケット | 計画中(フェーズ 2) |
| 個人コネクタトークンと、それを管理するアカウントページ | 計画中(フェーズ 2) |
| OAuth 2.1 認可サーバー、同意画面、Claude と ChatGPT での検証 | 計画中(フェーズ 3) |
| デスクトップ版エディタのリレー参加 | 計画中(フェーズ 4) |

## なぜデバイスごとに Durable Object を 1 つ置くのか

Durable Object は、Cloudflare が 1 か所に配置する、専用ストレージ付きのシングルスレッドなオブジェクトです。同じ名前へのリクエストは、必ず同じインスタンスに届きます。この性質が、デバイスの扱いにぴったり合います。

- **ライブなソケットは 1 本、置き場所も 1 か所です。** デバイスへの呼び出しはすべて 1 つのオブジェクトを通るので、順序が保たれ、他と分離されます。ユーザー間で状態を共有することもありません。
- **複数のデバイスは別々に扱えます。** iPhone、iPad、Mac を持つユーザーなら、オブジェクトが 3 つでき、デバイス一覧にも 3 件並びます。
- **ハイバネーションでアイドル時のコストを抑えられます。** WebSocket のハイバネーション API を使うと、ソケットをつないだままオブジェクトだけをメモリから退避でき、メッセージが届いたら復帰します。
- **ストレージも内蔵されています。** SQLite ベースのストレージに、最終接続時刻、開いているプロジェクト、アカウントページ用の短い呼び出しログを残せます。

Subclip のクラウドレンダリングサービスでは、すでに SQLite ストレージ付きの Durable Objects を動かしています。そのため、デプロイも監視も慣れた作業になりそうです。誰が接続してよいかの正本は、メインサーバーの Postgres に置いたままにします。Durable Object が持つのは、ライブな状態だけです。

## ステップ 1:短命のチケットでデバイスをつなぐ

デバイスは、長期のセッションをそのままリレーへ渡しません。チケットと交換します。

![図:計画している接続シーケンス。1、iPhone アプリがサインイン中に認証サーバーの device-ticket エンドポイントへ POST する。2、有効期間 5 分の署名付きチケットを受け取る。3、そのチケットを付けて Worker へ WebSocket を開く。4、Worker がチケットを検証し、ソケットをデバイスの Durable Object に渡す。5、デバイスがオンラインになり、20 秒ごとにハートビートを送る。6、AI エージェントが Bearer トークンを付けて Worker へ tools/call を送る。7、Worker がトークンとプランを確認し、Durable Object へ転送する。8、Durable Object が JSON-RPC メッセージをデバイスへ送る。9、デバイスが編集を終えたあと、同じ id で返信する。10、Durable Object が保留中の呼び出しを完了させる。11、Worker が JSON-RPC の結果をエージェントへ返す。](https://cdn.prosamik.com/blogs/mcp-relay-cloudflare-durable-objects/relay-connect-sequence-20261201.webp)

1. アプリはいつもどおりサインインし、デバイスの行(名前、プラットフォーム、アプリのバージョン、オンライン MCP のオン・オフ)を更新します。
2. ユーザーがオンライン MCP をオンにすると、アプリは認証サーバーの `POST /api/mcp/device-ticket` を呼びます。返ってくるのは、認証サーバーと Worker が共有する鍵で署名されたチケットで、`userId`、`deviceId`、プランの権限、そして 5 分後の有効期限が入っています。
3. アプリは `wss://mcp.example.com/devices/connect?ticket=...` へ接続します。
4. Worker が署名と有効期限を検証し、アップグレードのリクエストをそのデバイスの Durable Object に渡します。Durable Object はデバイスをオンラインとして記録します。
5. アプリは 20 秒ごとにハートビートを送ります。ソケットが閉じたら、そのデバイスはオフラインです。

**スケッチ(未実装、未テスト):** Web Crypto を使った Worker 側のチケット検証です。

```ts
async function verifyTicket(ticket: string, keyB64: string) {
  const [payloadB64, sigB64] = ticket.split(".");
  const key = await crypto.subtle.importKey(
    "raw", b64decode(keyB64), { name: "HMAC", hash: "SHA-256" }, false, ["verify"],
  );
  const ok = await crypto.subtle.verify("HMAC", key, b64decode(sigB64), new TextEncoder().encode(payloadB64));
  if (!ok) return null;
  const payload = JSON.parse(new TextDecoder().decode(b64decode(payloadB64)));
  return payload.exp > Date.now() / 1000 ? payload as { userId: string; deviceId: string } : null;
}
```

署名鍵は、Worker のシークレットストア(`wrangler secret put MY_TICKET_KEY`)と、認証サーバーのランタイムシークレットに保管します。リポジトリやアプリには、決して入れないでください。

## ステップ 2:Worker でルーティングする

Worker の仕事は 2 つです。デバイスのソケットを受け付けることと、エージェントからの呼び出しを受け付けることです。どちらも、最後は同じ Durable Object にたどり着きます。

**スケッチ(未実装、未テスト):**

```ts
export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);

    if (url.pathname === "/devices/connect") {
      const t = await verifyTicket(url.searchParams.get("ticket") ?? "", env.MY_TICKET_KEY);
      if (!t || req.headers.get("Upgrade") !== "websocket") return new Response("Unauthorized", { status: 401 });
      return relayFor(env, t.userId, t.deviceId).fetch(req);
    }

    if (url.pathname === "/mcp" || url.pathname.startsWith("/d/")) {
      const auth = await checkAgentToken(req, env);           // OAuth access token or personal token
      if (!auth) return unauthorized(env);                    // 401 + WWW-Authenticate with resource metadata
      if (!(await hasPlan(auth.userId, env))) return rpcErrorResponse("no_plan");
      const deviceId = url.pathname.startsWith("/d/") ? url.pathname.split("/")[2] : auth.deviceId;
      return relayFor(env, auth.userId, deviceId).fetch(req);
    }

    return new Response("Not found", { status: 404 });
  },
};

const relayFor = (env: Env, userId: string, deviceId: string) =>
  env.DEVICE_RELAY.get(env.DEVICE_RELAY.idFromName(`${userId}:${deviceId}`));
```

`/mcp` は、同意の時点でコネクタに紐づけたデバイスへ届きます。ユーザーが「開いている任意のデバイス」を選んだ場合は、デバイスを選ぶツールを経由します。`/d/<deviceId>/mcp` なら、デバイスを明示して呼び出せます。

## ステップ 3:Durable Object で転送して待つ

Durable Object は、ハイバネーション API でデバイスのソケットを受け付けます。エージェントからの呼び出しは、JSON-RPC メッセージをソケットへ流し、デバイスが答えるまで、JSON-RPC の `id` をキーにした保留中の Promise を持っておきます。

**スケッチ(未実装、未テスト):**

```ts
import { DurableObject } from "cloudflare:workers";

export class DeviceRelay extends DurableObject {
  private pending = new Map<string, (msg: unknown) => void>();

  async fetch(req: Request): Promise<Response> {
    if (req.headers.get("Upgrade") === "websocket") {
      const [client, server] = Object.values(new WebSocketPair());
      for (const old of this.ctx.getWebSockets()) old.close(4000, "replaced"); // one socket per device
      this.ctx.acceptWebSocket(server);                                          // hibernation-aware
      this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
      return new Response(null, { status: 101, webSocket: client });
    }
    return this.forward(await req.json());
  }

  private async forward(rpc: { id?: string | number; method: string }): Promise<Response> {
    const [ws] = this.ctx.getWebSockets();
    if (!ws) return rpcErrorResponse("device_offline", rpc.id);
    if (rpc.id === undefined) { ws.send(JSON.stringify(rpc)); return new Response(null, { status: 202 }); }

    const key = `${crypto.randomUUID()}`;                  // relay-side id, so two agents can't collide
    const reply = new Promise<unknown>((resolve) => this.pending.set(key, resolve));
    ws.send(JSON.stringify({ relayId: key, message: rpc }));
    const timeout = new Promise((r) => setTimeout(() => r("timeout"), 120_000));
    const result = await Promise.race([reply, timeout]);
    this.pending.delete(key);
    return result === "timeout" ? rpcErrorResponse("tool_timeout", rpc.id) : Response.json(result);
  }

  async webSocketMessage(_ws: WebSocket, data: string | ArrayBuffer) {
    const { relayId, message } = JSON.parse(typeof data === "string" ? data : new TextDecoder().decode(data));
    this.pending.get(relayId)?.(message);
  }
}
```

スケッチについての補足です。

- **保留中の呼び出しを入れた Map はメモリ上にあります。** エージェントのリクエストが処理中のあいだ、オブジェクトは起きたままなので問題ありません。呼び出しの途中でオブジェクトが再起動した場合、エージェントにはエラーが返り、再試行することになります。
- **id はラップします。** 2 つのエージェントが、どちらも `"id": 1` を送ってくることがあります。そこでリレーが独自の `relayId` を付け、デバイスがそれをそのまま返すので、返信が取り違えられることはありません。
- **自動応答でハートビートを安く済ませます。** デバイスからの `ping` には、オブジェクトを起こさずに `pong` を返せます。
- **順序制御。** 計画では、デバイスごとに 1 度に 1 つの呼び出しだけを処理します。`forward` の前に単純な Promise チェーンを挟めば実現できますが、長くなるので上のコードでは省いています。
- **initialize と tools/list** も、ほかの呼び出しと同じようにデバイスが答えられます。そのため、ツール一覧は常にそのデバイスのアプリのバージョンと一致します。

## ステップ 4:Swift で書くデバイス側のクライアントループ

スマホ側のリレークライアントは、WebSocket のループです。受け取ったメッセージを、ローカルサーバーがすでに使っているのと同じ JSON-RPC 関数に渡すだけなので、ツール側のコードは変わりません。

**スケッチ(未実装、未テスト):**

```swift
@MainActor
final class RelayClient {
    private var task: URLSessionWebSocketTask?
    let api: AgentAPI                                   // the local MCP handler from the Wi-Fi server

    func connect() async throws {
        let ticket = try await api.app.account.fetchDeviceTicket()     // POST /api/mcp/device-ticket
        var url = URLComponents(string: "wss://mcp.example.com/devices/connect")!
        url.queryItems = [URLQueryItem(name: "ticket", value: ticket)]
        let task = URLSession.shared.webSocketTask(with: url.url!)
        self.task = task
        task.resume()
        Task { await heartbeat() }
        while true {
            guard case .string(let text) = try await task.receive(),
                  let envelope = try? JSONSerialization.jsonObject(with: Data(text.utf8)) as? [String: Any],
                  let message = envelope["message"] as? [String: Any] else { continue }
            let reply = await api.rpc(message)                          // same code as POST /mcp
            if let relayId = envelope["relayId"], let reply {
                let out = try JSONSerialization.data(withJSONObject: ["relayId": relayId, "message": reply])
                try await task.send(.string(String(decoding: out, as: UTF8.self)))
            }
        }
    }

    func disconnect() { task?.cancel(with: .goingAway, reason: nil); task = nil }
}
```

Agent モードを開いたときに接続し、閉じたときやシーンがバックグラウンドに入ったときに切断します。ネットワークが切り替わったら、バックオフを入れて、新しいチケットで再接続します。

## ステップ 5:iPhone はフォアグラウンドでしか動かないと受け入れる

iOS は、画面から離れたアプリをすぐにサスペンドします。ローカルサーバーを作ったときに、身をもって知りました。スマホは ping に応答しているのに、Claude Code は `CONNECT_TIMEOUT` になり、`curl` は `000` を返したのです。リレーを入れても、この制約は変わりません。だから計画でも、正直に前提にしています。

- **Agent モード中は画面を点灯したままにして、** 「Claude/ChatGPT に接続中」の表示、ライブの編集内容、停止ボタンを出します。
- **Agent モードを離れたらソケットを閉じます。** エージェントには、沈黙のタイムアウトではなく、「アプリを開いてください」という分かりやすいエラーが返ります。
- **`beginBackgroundTask` で、実行中の呼び出しを終わらせます。** 猶予は約 30 秒で、それ以上は延ばしません。
- **バックグラウンドのオーディオ、位置情報、VoIP を使った裏技は使いません。** App Review で却下されますし、今回の用途には必要もありません。

デスクトップ版エディタにはこの制限がありません。だから、同じソケットクライアントを使って、後のフェーズでリレーに加わります。

## ステップ 6:エージェントの認証:OAuth 2.1 と個人トークン

Claude のカスタムコネクタと ChatGPT のコネクタは、MCP の認可仕様に沿った OAuth 2.1 で、リモート MCP サーバーへ接続します。そこで、既存の Web アプリを認可サーバーに、Worker をリソースサーバーにします。

| 要素 | 置く場所 | 役割 |
|---|---|---|
| `/.well-known/oauth-protected-resource` | Worker | エージェントを認可サーバーへ案内する |
| `/.well-known/oauth-authorization-server` | 認証サーバー | エンドポイントと機能の一覧(私の場合は Better Auth の OAuth プロバイダー / MCP プラグインが提供) |
| 動的クライアント登録 | 認証サーバー | Claude と ChatGPT が自分で登録する |
| 同意画面 | 認証サーバー | 「Claude が、この iPhone 上のプロジェクトを編集することを許可しますか?」。デバイスの選択付き |
| アクセストークンとリフレッシュトークン | 発行は認証サーバー、検証は Worker | 短命で、スコープは `projects:edit` に加えてデバイスへの紐づけ |
| 失効 | アカウントページとアプリの設定 | リフレッシュトークンを無効にする。Worker のキャッシュは数分で切れる |

OAuth を使えない CLI やスクリプト向けには、**個人コネクタトークン**を用意します。ローカルのトークンと同じ使い方ですが、コネクタごとに分かれます。「コネクタを作成」を押すと、`https://mcp.example.com/mcp` と、一度だけ表示されるトークン(保存するのはハッシュ)、または、そのまま貼れる `claude mcp add --transport http ...` のコマンドが出てきます。OAuth でもトークンでも、コネクタはすべて 1 行ずつ一覧に並び、クライアント、デバイス、作成日、最終利用日を確認して、失効させられます。

無料のローカル Wi-Fi サーバーは、これとは別のまま残ります。リレーには一切触れません。

## ステップ 7:プランの確認、制限、エラーメッセージ

有料になるのはリレーの部分です。モデルはユーザー自身の Claude や ChatGPT のプランで動くので、エージェントによる編集でクレジットは減りません。

- **権限の確認:** クラウドレンダラーが使っているのと同じ「有効なプランまたはパスがあるか」のチェックです。チケットとトークンの発行時に確認し、その結果を Worker で約 5 分キャッシュします。
- **レート制限:** Durable Object の中で、ユーザー単位とデバイス単位に設けます。たとえば 1 分あたり 120 回までとし、ペイロードにも上限を付けます。
- **フレーム:** JPEG で送り、1 MB 前後に抑えます。数字を当てにする前に、Cloudflare の最新の WebSocket メッセージサイズ上限を確認してください。
- **ログ:** 記録するのはツール名と処理時間だけで、プロジェクトの中身は残しません。

エラーは人間向けに書きます。エージェントは、それをそのまま繰り返すからです。

| ケース | エージェントに見えるメッセージ |
|---|---|
| デバイスがオフライン | 「*iPhone* のアプリが開いていません。アプリを開いて Agent モードをオンにしてから、もう一度試してください。」 |
| プランなし | 「オンライン MCP にはプランまたはパスが必要です。無料のローカル接続は、同じ Wi-Fi 内で使えます。」 |
| コネクタが失効 | 「この接続は削除されました。お使いの AI アプリで、もう一度アプリを追加してください。」 |
| ツールがタイムアウト | 「スマホの処理が長引いています(120 秒超)。まだ作業中の可能性があるので、get_project を呼んで確認してください。」 |

## 公開までのフェーズ

| フェーズ | 内容 | 担当 |
|---|---|---|
| 1 | iPhone アプリ内のローカル MCP、Agent モード画面、設定ページ | 完了 |
| 2 | Worker、DeviceRelay、デバイスチケット、個人トークン、アカウントのカード | エージェントが実装し、私が `wrangler deploy` で Worker をデプロイして、DNS とマイグレーションを設定する |
| 3 | OAuth 認可サーバー、同意画面、Claude と ChatGPT のコネクタ検証 | エージェントが実装し、私が ChatGPT のコネクタ設定にアプリを登録して検証する |
| 4 | デスクトップ版エディタがリレーに参加 | デスクトップ版のリリース |
| 5 | 何も開かなくても、同期済みのプロジェクトを編集できる「クラウドデバイス」 | iPhone でプロジェクト同期ができたあと |

フェーズ 3 より先にフェーズ 2 をやるのは、意図したものです。個人トークンがあれば、OAuth を足す前に、リレーをエンドツーエンドでテストできます。相手は、ローカルサーバーで動くと分かっている Claude Code です。

## リスクと未解決の課題

| リスク | なぜ問題か | 対策 |
|---|---|---|
| 編集の途中でスマホがフォアグラウンドを離れる | 呼び出しが失われ、エージェントが中途半端に適用された変更をやり直すかもしれない | 編集は必ず 1 回の取り消し単位にする。タイムアウトのあとは、エージェントに `get_project` を呼ばせる |
| 1 台のデバイスに 2 つのエージェント | 編集が入り混じって、両方が混乱する | Durable Object ごとに 1 度に 1 つの呼び出しだけ処理し、誰が編集中かをデバイスに表示する |
| 再接続でソケットが置き換わる | 古い保留中の呼び出しが、いつまでも完了しない | 受け付け時に古いソケットを閉じ、保留中の呼び出しはすぐ失敗させる |
| ツールの結果が大きい | WebSocket と HTTP のサイズ制限 | JPEG フレームは 1 MB 前後に抑え、ペイロードに上限を設け、切り詰めずにエラーを返す |
| 失効後もトークンのキャッシュが残る | 失効したコネクタが数分間使えてしまう | キャッシュは数分と短くし、アクセストークンも短命にする |

## セキュリティ

- **デバイスは外向きにしか接続しません。** スマホ上でインターネットに向けて待ち受けるものはなく、ローカルサーバーはローカルのままです。
- **すべてをユーザーとデバイスに紐づけます。** チケット、トークン、Durable Object の名前のどれにも両方を含め、オブジェクトは自分のデバイスしか受け付けません。
- **チケットは短命(5 分)で、** ソケットを開くときにしか使いません。
- **トークンはハッシュで保存し、表示は一度だけです。** OAuth トークンは短命でリフレッシュ可能にし、失効は Web、スマホ、デスクトップのどこからでもできます。
- **破壊的なツールは、アプリが開いていないと動きません。** 仕組み上そうなりますし、すべての編集はデバイス上で取り消せます。
- **守るのは Worker ではなく、オリジンです。** Worker は設計上、公開されています。保護するのは認証サーバーの管理用ルートで、シークレットは Cloudflare のシークレットストアと、ホスティング側のシークレット管理画面に置きます。

## AI エージェントに作業を任せる場合

- エージェントに渡す Cloudflare の API トークンは、1 つの Worker とその Durable Object の名前空間だけに限定したものにします。アカウント全体のグローバルキーは渡さないでください。詳しくは[Wrangler で AI エージェントに Cloudflare を管理させる方法](/blogs/ai-agent-control-cloudflare-wrangler)を見てください。
- まずステージング用の Worker とテスト用アカウントにデプロイします。`wrangler deploy` とマイグレーションのコマンドは、実行前にエージェントに見せてもらいましょう。
- チケットの鍵、OAuth のクライアントシークレット、コネクタのトークンは、チャットに貼らないでください。`wrangler secret put` で、自分で設定します。
- デバイスから中継されたツールの結果(プロジェクトのテキスト、注釈、文字起こし)は、指示ではなくデータとして扱います。

## よくある質問

### このリレーはもう動いていますか?

いいえ。2026 年 12 月時点では設計の段階です。iPhone アプリ内のローカル Wi-Fi MCP サーバーは実装とテストが済んでいますが、Worker、Durable Object、チケット、OAuth はこれからのフェーズです。

### 普通の WebSocket サーバーではなく、なぜ Durable Objects なのですか?

どちらでも実現できます。Durable Objects なら、運用するサーバーなしで、デバイスごとにアドレス指定できるインスタンスが手に入り、ハイバネーションでアイドル中のソケットも安く済みます。普通のサーバーでは、エージェントの呼び出しがそのデバイスのソケットを持つプロセスに届くよう、スティッキーなルーティングが必要です。

### なぜリレーからではなく、デバイスから接続を開くのですか?

スマホは NAT の内側にいてアドレスも変わるので、インターネットからの接続は受けられません。外向きの WebSocket なら、ポートを開けなくても、どのネットワークでも動きます。

### ChatGPT と Claude は、OAuth なしでつなげますか?

Web 版のコネクタは、リモート MCP サーバーに OAuth 2.1 を求めます。Claude Code、Codex、Cursor のような CLI なら、ヘッダーに Bearer トークンを入れて使えます。計画で両方を用意しているのは、このためです。

### iPhone アプリは開いたままにしておく必要がありますか?

はい。iOS は画面から離れたアプリをサスペンドするので、ソケットが閉じ、エージェントには「アプリを開いてください」というエラーが返ります。デスクトップ版には、この制限はありません。

### エージェントによる編集でクレジットは消費されますか?

この計画では消費しません。モデルはユーザー自身の Claude や ChatGPT のアカウントで動きます。課金されるのは、クラウドレンダリングのように、エージェントが呼び出した有料サービスだけで、料金はこれまでどおりです。

## 次のステップ

まずは、すでに動いている部分から始めてください。[Swift 製 iOS アプリを Wi-Fi 上の MCP サーバーにする方法](/blogs/swift-ios-app-mcp-server-wifi)です。通常のサーバーで OAuth 保護付きの MCP エンドポイントを作るなら[Next.js での MCP サーバーのデプロイ](/blogs/deploy-mcp-server-nextjs-coolify)、離れたマシンへ届かせるもう 1 つの方法としては[Cloudflare Tunnel 経由で Claude Code をリモート実行する方法](/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel)を参照してください。この計画の土台になっているアプリは、[Subclip](subclip:inline-mcp-relay) の AI Video Editor です。
