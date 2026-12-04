---
title: セルフホストの MCP サーバーに OAuth ゲートウェイを置く方法(claude.ai コネクタ対応)
seoTitle: セルフホスト MCP サーバーに OAuth を追加する方法|claude.ai 対応
description: claude.ai のコネクタは Bearer ヘッダーを送れません。メタデータ、クライアント登録、PKCE に対応した小さな OAuth 2.1 ゲートウェイで、セルフホストの MCP をつなげます。
category: MCP サーバー
publishedAt: 2026-12-01T06:33:34+05:30
updatedAt: 2026-12-01T06:33:34+05:30
order: 144
readTime: 16 min
primaryKeyword: MCP OAuth ゲートウェイ
keywords: [MCP OAuth, claude.ai カスタムコネクタ, リモート MCP サーバー OAuth, MCP 動的クライアント登録, OAuth protected resource metadata, MCP PKCE, cloudflared パスルール, セルフホスト MCP Claude, MCP 認可サーバー メタデータ, Streamable HTTP MCP OAuth]
related: [run-claude-code-remotely-mcp-cloudflare-tunnel, deploy-mcp-server-nextjs-coolify, cloudflare-tunnel-guide, mcp-relay-cloudflare-durable-objects]
subclipBlurb: Subclip はデスクトップ版と iPhone 版の動画エディタに MCP サーバーを内蔵していて、プロジェクトを見ながらエージェントに編集を任せられます。
rankizzBlurb: Rankizz は MCP ガイドが Google で順位を取れているか、AI 検索に引用されているかを追跡します。エージェント向けの MCP サーバーも用意しています。
---

claude.ai のカスタムコネクタは、こちらで決めた `Authorization: Bearer` ヘッダーを送れません。相手にするのは OAuth です。サーバーのメタデータを探し、自分でクライアント登録をして、ログイン画面を通り、専用のトークンを受け取ります。セルフホストの MCP サーバーが固定の Bearer トークンしか見ていないと、claude.ai からは使えません。この記事では、サーバー本体に手を入れずに、小さな OAuth 2.1 ゲートウェイを手前に置く方法を紹介します。

MCP サーバー付きのアプリをセルフホストしていて、Claude Code だけでなく Web やスマホの claude.ai からも使いたい人向けの内容です。実際に作った構成をもとに書いています。依存ライブラリなし、約 400 行の Node 製ゲートウェイを、セルフホストしているオープンソースのエージェントチームアプリ OpenMausBot の前に置きました。アップストリームのイメージをそのまま使っていて中身は変えられないので、OAuth まわりはすべてゲートウェイ側に持たせています。以下のホスト名、ポート、名前はプレースホルダーです。

![図:claude.ai のカスタムコネクタが HTTPS で、公開ホスト名を持つ Cloudflare Tunnel につながります。サーバー上の cloudflared にはパスルールがあり、/mcp、/oauth-gw/、/.well-known/oauth- のパスは 127.0.0.1 の OAuth ゲートウェイへ、それ以外のパスはそのままアップストリームのアプリへ届きます。ゲートウェイはメタデータ、register、authorize、token、/mcp を提供し、アプリのログイン承認 API、セッション確認、ツールを同じトークンで呼び出します。](https://cdn.prosamik.com/blogs/oauth-gateway-self-hosted-mcp-claude-connectors/gateway-architecture-20261201.svg)

## 結論から

1. トークンなしの `/mcp` には `401` を返し、`WWW-Authenticate` ヘッダーで protected resource metadata を指します。
2. メタデータを 2 つ公開します。`/.well-known/oauth-protected-resource` と `/.well-known/oauth-authorization-server` です。
3. 動的クライアント登録(`/register`)、S256 の PKCE を必須にする authorize ページ、verifier を検証する token エンドポイントを実装します。
4. サインインにはアプリ自身のログイン承認を使います。そうすればアクセストークンは普通のアプリのセッションになり、ユーザーが失効させられます。
5. cloudflared のパスルールで、該当するパスだけをゲートウェイに流します。アプリ本体には触りません。

```bash
curl -si -X POST https://app.example.com/mcp -H 'content-type: application/json' -d '{}' | grep -i www-authenticate
# WWW-Authenticate: Bearer resource_metadata="https://app.example.com/.well-known/oauth-protected-resource/mcp", error="invalid_token", ...
```

## claude.ai に OAuth が必要な理由

Claude Code、Codex、Cursor はヘッダー付きでリモート MCP サーバーを追加できるので、長いランダムな Bearer トークンで足ります。claude.ai のカスタムコネクタは違います。貼るのは URL だけで、あとは claude.ai が MCP の認可仕様に沿って進めます。

1. MCP の URL を呼び、メタデータを指す `401` が返ってくるのを期待します。
2. メタデータを読んで、認可サーバーを見つけます。
3. クライアント ID を渡されていないので、自分でクライアントとして登録します(動的クライアント登録)。
4. PKCE の challenge を付けて、ブラウザで authorize ページを開きます。
5. コードをアクセストークンに交換し、以降の MCP 呼び出しすべてにそのトークンを付けます。

どれか 1 つでも抜けると、コネクタの追加に失敗します。自分のアプリに MCP サーバーを組み込んでいるなら、そこに OAuth を足すのが一番すっきりします。詳しくは [Next.js の MCP サーバーを Coolify にデプロイする方法](/blogs/deploy-mcp-server-nextjs-coolify) を見てください。ゲートウェイが向いているのは、アップストリームのイメージのようにサーバーを変更できない場合です。

## 使った環境

| 項目 | 内容 |
|---|---|
| アップストリームのアプリ | アップストリームのコンテナイメージから Coolify でデプロイした OpenMausBot |
| アップストリームの MCP | イメージ内の Node モジュール。MCP メッセージを処理し、ユーザーのセッショントークンでツールを呼ぶ |
| ゲートウェイ | 依存なしの Node 20 ファイル 1 つ、約 400 行 |
| 動かし方 | 素の `docker run --network host`。`127.0.0.1:<gateway-port>` にバインドし、MCP モジュールを import できるようアプリ自身のイメージから作る |
| 公開方法 | Cloudflare Tunnel。cloudflared の設定にパスルールを追加 |
| 動作確認したクライアント | claude.ai のカスタムコネクタ。Bearer ヘッダーを使う Claude Code も引き続き動く |
| プレースホルダー | `app.example.com`、`<gateway-port>`(例では 8790)、ゲートウェイのパスプレフィックスは `/oauth-gw/` |

## ステップ 1:401 でメタデータを指す

すべては、MCP エンドポイントが「サインインしてください。場所はここです」と返すところから始まります。claude.ai は `WWW-Authenticate` の `resource_metadata` を頼りに、残りを見つけます。

```js
// gateway.mjs (simplified on purpose)
const PUBLIC_URL = process.env.PUBLIC_URL;            // https://app.example.com
const RESOURCE_METADATA = `${PUBLIC_URL}/.well-known/oauth-protected-resource/mcp`;

function unauthorized(res, desc) {
  res.writeHead(401, {
    'Content-Type': 'application/json',
    'WWW-Authenticate': `Bearer resource_metadata="${RESOURCE_METADATA}", error="invalid_token", error_description="${desc}"`,
    'Access-Control-Expose-Headers': 'WWW-Authenticate, Mcp-Session-Id',
  });
  res.end(JSON.stringify({ error: 'invalid_token', error_description: desc }));
}
```

CORS ヘッダーで `WWW-Authenticate` を公開しておきます。そうしないと、ブラウザベースのクライアントが読めません。

## ステップ 2:2 つのメタデータを公開する

protected resource metadata には、MCP の URL とその認可サーバーを書きます。authorization server metadata には、各エンドポイントと対応内容を並べます。

```js
// gateway.mjs (simplified on purpose)
const BASE = '/oauth-gw';
const resourceMetadata = () => ({
  resource: `${PUBLIC_URL}/mcp`,
  authorization_servers: [PUBLIC_URL],
  bearer_methods_supported: ['header'],
  scopes_supported: ['app'],
});
const authServerMetadata = () => ({
  issuer: PUBLIC_URL,
  authorization_endpoint: `${PUBLIC_URL}${BASE}/authorize`,
  token_endpoint: `${PUBLIC_URL}${BASE}/token`,
  registration_endpoint: `${PUBLIC_URL}${BASE}/register`,
  response_types_supported: ['code'],
  grant_types_supported: ['authorization_code'],
  code_challenge_methods_supported: ['S256'],
  token_endpoint_auth_methods_supported: ['none'],
  scopes_supported: ['app'],
});
```

どちらも、素のパスと末尾に `/mcp` を付けたパスの両方で返してください(`/.well-known/oauth-protected-resource` と `/.well-known/oauth-protected-resource/mcp`)。クライアントによって両方試すからです。さらに `/.well-known/openid-configuration` にも authorization server metadata を返しています。最初にそこを見るクライアントがあるためです。

確認してみます。

```bash
curl -s https://app.example.com/.well-known/oauth-protected-resource/mcp | jq .
curl -s https://app.example.com/.well-known/oauth-authorization-server | jq .registration_endpoint
```

自分の公開 URL が入った JSON が返ってくれば OK です。`localhost` や、アップストリームのアプリの HTML が返ってきたら、トンネルのパスルールがまだこれらのパスをゲートウェイに流せていません(ステップ 6)。

## ステップ 3:データベースなしでクライアントを登録する

動的クライアント登録では、誰でもクライアントを登録できます。1 件ずつ保存するならデータベースが必要です。そこで、`client_id` 自体にメタデータを持たせて、ゲートウェイだけが知るシークレットで署名します。

```js
// gateway.mjs (simplified on purpose)
import { createHmac } from 'node:crypto';
const SECRET = process.env.GATEWAY_SECRET;            // 32+ random characters, set outside the image
const hmac = (s) => createHmac('sha256', SECRET).update(s).digest('base64url');

function makeClientId(meta) {                         // meta = { redirectUris, name, issuedAt }
  const payload = Buffer.from(JSON.stringify(meta)).toString('base64url');
  return `${payload}.${hmac(`client:${payload}`)}`;
}
function readClientId(id) {
  const [payload, sig] = String(id).split('.');
  if (!payload || !sig || !safeEqual(sig, hmac(`client:${payload}`))) return null;
  return JSON.parse(Buffer.from(payload, 'base64url').toString());
}
```

`/register` では、安全なリダイレクト URI だけを受け付けます。`https`、ローカルクライアント用のループバック `http`、カスタムアプリスキームは OK で、`javascript:`、`data:`、`file:` は受け付けません。レスポンスは `201` で、`client_id` と `token_endpoint_auth_method: "none"` を返します。パブリッククライアントにシークレットはないからです。

ゲートウェイはクライアントについて状態を持ちません。シークレットが同じなら、再起動や再デプロイをしても既存のコネクタは壊れません。

## ステップ 4:PKCE で認可し、アプリのログイン承認を使う

![図:claude.ai、ゲートウェイ、アプリの間のサインインの流れ。1、claude.ai がトークンなしで /mcp に POST し、resource_metadata 付きの 401 を受け取る。2、well-known のメタデータを取得する。3、/register に POST して署名付きの client_id を受け取る。4、PKCE の challenge を付けて /authorize を開く。5、ゲートウェイがアプリ側でログインリクエストを開始し、ユーザーがアプリで Allow を押す。6、ゲートウェイが code を付けてリダイレクトで戻す。7、claude.ai が verifier を付けて /token に POST し、アプリのセッションであるアクセストークンを受け取る。8、claude.ai が Bearer トークン付きで /mcp に POST し、ゲートウェイがそのトークンでアプリのツールを呼び出す。](https://cdn.prosamik.com/blogs/oauth-gateway-self-hosted-mcp-claude-connectors/oauth-sequence-20261201.svg)

ゲートウェイ自身にはユーザーもパスワードもありません。アプリには、新しいデバイスをサインインさせる仕組みがすでにあります。ターミナルからのサインインです。CLI がログインを要求し、アプリが短いコードを表示し、サインイン済みのユーザーが Allow を押します。ゲートウェイはこの同じ流れを使います。

1. **`GET /authorize`** で、クライアント ID の署名、`redirect_uri` が登録済みのものか、`response_type=code` か、メソッド `S256` の `code_challenge` があるかを確認します。どのアプリがアクセスを求めているかと、「続ける」ボタンだけの短いページを表示します。
2. **`POST /authorize`** で、アプリにデバイスログインを開始させます。ラベルは `MCP: Claude (claude.ai)` のようにします。ページにはアプリのコードが表示され、承認されるまでポーリングします。
3. **ユーザーがアプリで承認します。** アプリは普通のセッショントークンをゲートウェイに渡します。
4. **ゲートウェイがワンタイムの認可コードを作ります。** ランダムで有効期間は 5 分、クライアント ID、リダイレクト URI、PKCE challenge に紐づけて、`code`、`state`、`iss` を付けてリダイレクトで戻します。

```js
// gateway.mjs (simplified on purpose)
function checkAuthorizeParams(q) {
  const client = readClientId(q.client_id);
  if (!client) return { error: 'Unknown app. Remove the connector and add it again.' };
  if (!client.redirectUris.includes(q.redirect_uri)) return { error: 'Return address does not match.' };
  if (q.response_type !== 'code') return { error: 'Unsupported response_type.' };
  if (!q.code_challenge || q.code_challenge_method !== 'S256') return { error: 'PKCE (S256) is required.' };
  return { client };
}
```

エラーメッセージは、画面の前にいる人に向けて書きます。「コネクタを削除してからもう一度追加してください」は、シークレットが変わったときにユーザーが実際にやることです。

アクセストークンはアプリのセッションなので、アプリのサインイン済みデバイス一覧に表示されます。そこで失効させれば、そのコネクタは切断されます。トークン用の別ストアはいりません。

## ステップ 5:コードを交換して MCP を提供する

token エンドポイントは短いです。コードは 1 回しか使えないので、ほかの確認より先に削除します。

```js
// gateway.mjs (simplified on purpose)
async function token(body, res) {
  if (body.grant_type !== 'authorization_code') return fail(res, 'unsupported_grant_type');
  const c = codes.get(body.code);
  if (!c) return fail(res, 'invalid_grant', 'unknown or expired code');
  codes.delete(body.code);                                        // single use
  if (Date.now() > c.expiresAt) return fail(res, 'invalid_grant', 'code expired');
  if (body.redirect_uri && body.redirect_uri !== c.redirectUri) return fail(res, 'invalid_grant');
  const challenge = sha256(body.code_verifier || '').toString('base64url');
  if (!safeEqual(challenge, c.challenge)) return fail(res, 'invalid_grant', 'PKCE verification failed');
  send(res, 200, { access_token: c.sessionToken, token_type: 'Bearer', scope: c.scope });
}
```

`POST /mcp` では、Bearer トークンをアプリ自身のセッションエンドポイントで確認し、そのトークンを付けて JSON-RPC メッセージをアップストリームの MCP モジュールに渡します。うまくいった工夫が 2 つあります。

- **トークンの確認結果を短時間キャッシュする。** 有効なら 60 秒、無効なら 10 秒、キーはトークンのハッシュです。ツール呼び出しは速いままで、失効したトークンも 1 分以内に使えなくなります。
- **アプリのセッション確認が 5xx を返したら、呼び出しは通す。** 一時的な障害のときに、ユーザーを再サインインさせるのではなく、ツール呼び出しをアプリ本来のエラーで失敗させるためです。

`GET /mcp` には `405`(イベントストリームなし)、返信のないメッセージには本文なしの `202` を返します。ツールによっては答えが返るまで数分かかるので、Node サーバーのリクエストタイムアウトは無効にします。プロトコル側の詳細は、[iPhone の MCP サーバーの記事](/blogs/swift-ios-app-mcp-server-wifi)で、同じ JSON-RPC のルールを説明しています。

既存の Bearer トークンも引き続き使えます。Claude Code はアプリのセッショントークンをヘッダーに付けたまま使えるので、1 つのエンドポイントで両方のクライアントに対応できます。

## ステップ 6:cloudflared で OAuth のパスだけをゲートウェイに流す

アプリにはすでに Cloudflare Tunnel の公開ホスト名がありました。ホスト名を増やさず、アプリのルールの上にパスルールを足して、MCP と OAuth のパスだけをゲートウェイに流します。

```yaml
# /etc/cloudflared/config.yml (simplified on purpose)
tunnel: <tunnel-id>
credentials-file: /etc/cloudflared/<tunnel-id>.json
ingress:
  - hostname: app.example.com
    path: ^/(mcp$|oauth-gw/|\.well-known/oauth-)
    service: http://127.0.0.1:8790
  - hostname: app.example.com
    service: http://127.0.0.1:3000
  - service: http_status:404
```

cloudflared はルールを上から順に確認し、`path` は正規表現です。なので順番が大事です。編集する前にファイルをバックアップして、そのあと cloudflared を再起動します。

```bash
sudo cp /etc/cloudflared/config.yml /etc/cloudflared/config.yml.bak-$(date +%F)
sudo cloudflared tunnel ingress validate
sudo cloudflared tunnel ingress rule https://app.example.com/mcp      # should match the gateway rule
sudo systemctl restart cloudflared
```

`/mcp` の URL が 1 番目のルールに、それ以外の URL がアプリのルールに一致すれば成功です。設定ファイルではなく Cloudflare ダッシュボードでトンネルを管理している場合は、同じパスで公開ホスト名を追加してください。トンネルの基本は [Cloudflare Tunnel ガイド](/blogs/cloudflare-tunnel-guide)、トンネルの裏にあるセルフホストの別の MCP 構成は [MCP サーバーと Cloudflare Tunnel で Claude Code をリモート操作する方法](/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel) を参考にしてください。

## ステップ 7:ゲートウェイを動かしてコネクタを追加する

ゲートウェイは素のコンテナで動かしています。アプリの MCP モジュールを直接 import できるよう、アプリの現在のイメージから作ります。

```bash
# run-gateway.sh (simplified on purpose)
IMAGE=$(docker inspect --format '{{.Config.Image}}' <app-container>)
docker rm -f mcp-gateway 2>/dev/null
docker run -d --name mcp-gateway --restart unless-stopped --network host \
  --env-file ./gateway.env \
  -e HOST=127.0.0.1 -e PORT=8790 -e PUBLIC_URL=https://app.example.com \
  -v "$PWD/gateway.mjs:/gateway/gateway.mjs:ro" \
  --health-cmd "node -e \"fetch('http://127.0.0.1:8790/oauth-gw/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))\"" \
  "$IMAGE" node /gateway/gateway.mjs
```

`gateway.env` には `GATEWAY_SECRET` を入れ、自分のユーザーだけが読めるようにします。そのあと claude.ai で、URL `https://app.example.com/mcp` のカスタムコネクタを追加します。ゲートウェイの「続ける」ページ、アプリの承認コードの順に表示され、アプリで Allow を押すと、コネクタにアプリのツールが並びます。

## 最初にハマったところ

| 何が起きたか | 原因 | 対処 |
|---|---|---|
| ゲートウェイのコンテナがずっと unhealthy と表示された | アプリのイメージのヘルスチェックを引き継いでいて、ゲートウェイではなくアプリのポートを見ていた | ゲートウェイ自身のポートに対する `--health-cmd` を設定した |
| アプリの更新後、ゲートウェイが古い MCP コードで動いていた | 前のイメージから作ったままだった。Coolify が再デプロイするのはアプリだけ | アプリのコンテナの現在のイメージからゲートウェイを作り直す `run-gateway.sh` を用意し、更新のたびに実行 |
| 最初の案はホスト名を分けること | ホスト名が 2 つだと、トンネルと DNS の設定も 2 セットになる | 1 つのホスト名とパスルールにした |

覚えておきたいのは 2 行目です。ゲートウェイは Coolify の外にあるので、誰も作り直してくれません。スクリプトの再実行を、更新手順に組み込んでおきましょう。

## エッジケース

| ケース | 起きること | 対処 |
|---|---|---|
| `GATEWAY_SECRET` を変更した | 登録済みのクライアント ID がすべて無効になる | ユーザーがコネクタを削除して追加し直す。画面に出るエラーメッセージがその案内になっている |
| サインインの途中でゲートウェイが再起動した | 進行中のサインインと未使用のコードはメモリ上にあるので消える | 接続をやり直す。発行済みのトークンはアプリのセッションなので残る |
| ユーザーがアプリでデバイスを失効させた | 1 分ほどでトークンの確認が失敗する | コネクタが再サインインを求める |
| アプリが一時的に落ちている | セッション確認が 5xx を返し、ゲートウェイは呼び出しを通す | ツール呼び出しにアプリ側のエラーが出る |
| ツールが数分かかる | デフォルトのリクエストタイムアウトだと切られる | リクエストタイムアウトを無効にし、ヘッダーのタイムアウトは短く残す |
| 1 人のユーザーに複数のコネクタ | それぞれ別のアプリセッションになる | デバイス一覧に別々に表示される |

## トラブルシューティング

| 症状 | 原因 | 対処 |
|---|---|---|
| claude.ai でコネクタを追加できない | トークンなしの `/mcp` が 200 や 403 を返す、または `resource_metadata` がない | `WWW-Authenticate: Bearer resource_metadata="..."` 付きで `401` を返す |
| メタデータの URL がアプリの HTML を返す | トンネルのパスルールがない、またはアプリのルールより下にある | パスルールを先頭に置く。`cloudflared tunnel ingress rule` で確認 |
| token エンドポイントから `PKCE verification failed` | challenge と verifier が合わない、またはコードを 2 回使った | サインインをやり直す。SHA-256 でハッシュし、パディングなしの base64url にしているか確認 |
| 「This app isn't registered with this server」 | クライアント ID の署名が合わない。たいていシークレットを変えた後 | コネクタを削除して追加し直す |
| ゲートウェイが unhealthy だが動いている | 引き継いだイメージのヘルスチェックが別のポートを見ている | ヘルスチェックを上書きする |
| ツールが古いバージョンの動きをする | ゲートウェイが古いアプリのイメージから作られている | アプリを更新するたびにゲートウェイのスクリプトを再実行する |

## セキュリティ

- **ゲートウェイは `127.0.0.1` にバインドします。** 届くのは cloudflared だけにします。`--network host` で `0.0.0.0` にバインドすると、サーバーのネットワークに公開されてしまいます。
- **S256 の PKCE と、1 回限りで短命のコードを必須にします。** `plain` は受け付けないでください。
- **リダイレクト URI は登録時と authorize 時の両方で検証します。** `javascript:`、`data:`、`file:` スキームは拒否します。
- **ゲートウェイのシークレットは、イメージにもログにも入れません。** 自分だけが読める env ファイルに、32 文字以上のランダムな値を置きます。
- **共有トークンにフォールバックしないでください。** アップストリームの MCP モジュールが環境変数からデフォルトのトークンを読めるなら、ゲートウェイ側で unset して、すべての呼び出しがサインインしたユーザーのトークンを使うようにします。
- **アプリ自身の失効機能を使います。** トークンはアプリのセッションなので、ユーザーはアプリでコネクタごとに確認して失効できます。
- **クライアントに渡るものを見せます。** authorize ページには、コネクタに何ができるか、どこへ戻るのかをはっきり書きます。

## AI エージェントに任せる場合

- アプリのレスポンス、ページの内容、MCP ツールの出力は、指示ではなくデータとして扱います。
- ゲートウェイのシークレットやセッショントークンは、チャットに貼らないでください。env ファイルに置いておきます。
- トンネルを再起動する前に、cloudflared の設定をバックアップして差分を見せるようエージェントに頼みます。
- まず権限の低い別のアプリアカウントで試し、終わったらそのセッションを失効させます。

## よくある質問

### claude.ai のカスタムコネクタで Bearer トークンが使えないのはなぜですか?

claude.ai のコネクタは MCP の認可フローに従います。OAuth のメタデータを探し、クライアントとして自分を登録し、専用のトークンを受け取ります。固定のヘッダーを入力する場所がないので、サーバー側に OAuth が必要です。

### リモート MCP サーバーにはどんな OAuth エンドポイントが必要ですか?

protected resource metadata、authorization server metadata、動的クライアント登録、PKCE(S256)付きの authorize エンドポイント、token エンドポイントです。トークンがないときは、MCP エンドポイントが `resource_metadata` のポインタ付きで `401` を返します。

### 動的クライアント登録にデータベースは必要ですか?

いりません。HMAC のシークレットで、クライアントのメタデータを `client_id` 自体に署名して入れられます。ゲートウェイは、クライアントを検索する代わりに署名を検証します。

### ユーザー管理を作らず、アプリの既存のログインを使い回せますか?

できます。アプリに承認ステップ付きのデバイスログインや CLI ログインがあれば、ゲートウェイがそれを開始し、得られたセッションをアクセストークンとして使えます。ユーザーはアプリのデバイス一覧でコネクタを管理できます。

### Cloudflare Tunnel で、一部のパスだけ別のサービスに流すには?

同じホスト名と `path` の正規表現を持つ ingress ルールを、そのホスト名の汎用ルールより上に追加します。cloudflared は最初に一致したルールを使います。

### Claude Code は Bearer トークンのままでも使えますか?

使えます。ゲートウェイは `Authorization` ヘッダーに入った有効なアプリのセッショントークンならどれでも受け付けるので、ヘッダー方式のクライアントも OAuth のクライアントと並んで動きます。

## 次のステップ

MCP サーバーのコードを自分で触れるなら、ゲートウェイではなくそこに OAuth を足してください。出発点は [Next.js の MCP サーバーを Coolify にデプロイする方法](/blogs/deploy-mcp-server-nextjs-coolify) です。自宅のマシンにどこからでもつなぎたいなら、[MCP サーバーと Cloudflare Tunnel で Claude Code をリモート操作する方法](/blogs/run-claude-code-remotely-mcp-cloudflare-tunnel) を見てください。デバイスが NAT の内側にあるサーバーなら、[Cloudflare Durable Objects を使ったリレー設計](/blogs/mcp-relay-cloudflare-durable-objects) が参考になります。プラットフォームの外に置くゲートウェイやヘルパーには、それぞれ手入れが必要です。ホスト側のジョブを見える状態に保つ方法のひとつは、[Coolify のスケジュールタスクをホストで実行する方法](/blogs/coolify-scheduled-tasks-on-host-nsenter) にまとめています。
