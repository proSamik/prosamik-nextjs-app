---
title: Next.js の無料ツール API ルートを不可視の Cloudflare Turnstile で守る方法(Captcha なし)
seoTitle: Next.js の API ルートを Turnstile で守る方法
description: 有料の Next.js API ルートをスクリプトから守る方法です。不可視の Cloudflare Turnstile なら Captcha は出さず、ログイン済みユーザーはそのまま通り、失敗時はログインを促します。
category: デプロイ
publishedAt: 2026-12-04T07:40:00+05:30
updatedAt: 2026-12-04T07:40:00+05:30
order: 146
readTime: 13 min
primaryKeyword: cloudflare turnstile nextjs api route
keywords: [cloudflare turnstile nextjs, turnstile 不可視モード, api ルート bot 対策, turnstile siteverify nextjs, nextjs 環境変数 docker ビルド, turnstile エラー 110200, turnstile エラー 600010, 無料ツール api 悪用対策, api ルート レート制限 redis]
related: [nextjs-dynamic-routes-503-scraper-coolify, why-build-free-tools-even-if-they-dont-convert, stop-scraping-own-website-json-feed, coolify-healthcheck-nextjs-docker-railpack]
subclipBlurb: Subclip のサイトでは YouTube・TikTok・Instagram の無料ダウンロードツールを公開していて、その API ルートをこの方法で守っています。
rankizzBlurb: Rankizz は、無料ツールのページが Google で上位に出ているか、AI 検索に引用されているかを、Web アプリ・REST API・MCP サーバーで追跡できます。
---

サイトに無料ツールを置くと、その API ルートは誰にでも見えてしまいます。ネットワークタブを開いてリクエストをコピーすれば、スクリプトからいくらでも呼べます。そのルートが有料のダウンロード API のようにお金を使う処理だと、スクリプトにクォータを食われて、本物のユーザーが 1 日の上限に引っかかります。

Subclip のサイトにある無料の動画ダウンロードツールでは、Cloudflare Turnstile の**不可視モード**でこの問題を解決しました。ブラウザはバックグラウンドで Cloudflare から 1 回限りのトークンをもらい、ヘッダーに載せて送ります。API ルートは、有料の処理に入る前にそのトークンを Cloudflare に確認します。訪問者に Captcha は見えません。ログイン済みのユーザーはチェックを飛ばします。広告ブロッカーやプライバシーツールのせいで本物の人が失敗した場合は、パズルを解かせる代わりにログインを案内します。

この記事では、クライアント側のコード、サーバー側のガード、ログアウト中の訪問者を 30 分間すべて弾いてしまったデプロイのバグ、テストの方法、遅延がどれくらい増えるかをまとめます。

![図:ブラウザはバックグラウンドで Cloudflare からトークンを受け取り、x-turnstile-token ヘッダー付きで POST /api/youtube-video を送ります。Next.js の API ルートは、まずクロスサイトのリクエストを拒否し、次に Cloudflare の siteverify でトークンを検証します。有効なトークンなら、IP ごとの Redis 制限を通って有料プロバイダーへ進みます。トークンが無効または未送信の場合は、ログイン済みの訪問者だけ通します。それ以外は 403 bot_check_failed を返し、ページ側でログインモーダルを開きます。](https://cdn.prosamik.com/blogs/protect-nextjs-api-routes-cloudflare-turnstile/turnstile-request-flow-20261204.svg)

## 先に結論

1. Cloudflare ダッシュボードで Turnstile ウィジェットを作り、**Invisible** に設定して、本番のホスト名を追加します。
2. サイトキーは `NEXT_PUBLIC_TURNSTILE_SITE_KEY`、シークレットは `TURNSTILE_SECRET_KEY` に入れます。Docker でビルドするなら、Dockerfile に `ARG NEXT_PUBLIC_TURNSTILE_SITE_KEY` を書いてください。
3. ブラウザでは `render=explicit` で画面外にウィジェットを描画し、トークンを待ってから、API を呼ぶたびに `x-turnstile-token` ヘッダーで送ります。
4. API ルートでは、有料の呼び出しより前に、クロスサイトのリクエストを拒否し、トークンをシークレットと一緒に `https://challenges.cloudflare.com/turnstile/v0/siteverify` へ POST して、`success` と `hostname` を確認します。
5. トークンがない、または無効な場合、ログイン済みユーザーは通し、それ以外には `403 { code: "bot_check_failed" }` を返します。ページ側はこのコードを受けたらログインモーダルを表示します。
6. プライバシーポリシーに Turnstile のプライバシー補足へのリンクを追加します。不可視モードでは Cloudflare がこれを求めています。

## 動作確認した環境

| 項目 | 内容 |
| --- | --- |
| アプリ | Subclip のサイト(YouTube、TikTok、Instagram、Facebook、X の無料動画ダウンロードツール) |
| フレームワーク | Next.js 16.3、App Router、route handlers |
| 認証 | Better Auth(Cookie セッション。デスクトップアプリ向けに bearer トークンも対応) |
| レート制限 | Redis |
| ホスティング | Coolify、Dockerfile ビルド |
| Turnstile | 無料プラン、不可視モード |
| 時期 | 2026 年 12 月 |

## Captcha、API キー、Referer チェックではダメな理由

- **見える Captcha**はスクリプトを止められますが、ワンクリックで終わるはずのツールに手間が増えます。無料ツールは速さが命です。
- **ページに埋め込んだ API キー**は、ページを開いた瞬間に丸見えです。スクリプトがそのままコピーできます。
- **`Origin` や `Referer` のチェック**は、ブラウザがこれらのヘッダーを付けるので、他サイトのページから API を呼ばれるのは防げます。ただスクリプトなら好きな値を入れられます。やる価値はありますが、それだけでは足りません。
- **IP ごとのレート制限**も効きますが、スクレイパーは住宅用プロキシを使い回します。[前に書いた障害](/blogs/nextjs-dynamic-routes-503-scraper-coolify)では、3,144 個の別々の IP から 3,651 リクエストが来ました。

Turnstile のトークンは、Cloudflare のチェックを通る本物のブラウザからしか出てきません。1 つのトークンは 1 回しか使えず、5 分で期限が切れるので、コピーしてもスクリプトの役には立ちません。

## ステップ 1:ウィジェットとキーを作る

Cloudflare ダッシュボードで Turnstile を開き、ウィジェットを追加します。

- **ホスト名:**本番のドメインを入れます。例:`example.com` と `www.example.com`。`localhost` は、開発中に本物のチェックを動かしたいときだけ追加してください。
- **ウィジェットモード:**Invisible。

キーは 2 つもらえます。

| キー | 置き場所 | 役割 |
| --- | --- | --- |
| サイトキー | ブラウザのバンドル(公開) | ブラウザが Cloudflare にトークンを頼むときに、ウィジェットを識別する |
| シークレットキー | サーバーのみ | トークンが本物か、サーバーが Cloudflare に問い合わせる |

```bash
# .env
NEXT_PUBLIC_TURNSTILE_SITE_KEY=<your-site-key>
TURNSTILE_SECRET_KEY=<your-secret-key>
```

ウィジェットに `localhost` を入れずにローカルで試したいときは、Cloudflare が公開しているテストキーが使えます。サイトキー `1x00000000000000000000BB` とシークレット `1x0000000000000000000000000000000AA` の組み合わせは、不可視モードで常に成功します。レスポンスのホスト名は `example.com` になります。

## ステップ 2:ブラウザでトークンを取る

Cloudflare のスクリプトを 1 回だけ読み込み、画面外に不可視のウィジェットを描画して、トークンで resolve します。`display: none` ではなく `left: -10000px` を使ってください。そうしないとチャレンジの iframe が動けません。

```ts
// lib/turnstile-client.ts
const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
export const TURNSTILE_HEADER = 'x-turnstile-token';

let loader: Promise<any> | null = null;

function loadTurnstile(): Promise<any> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  loader ??= new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = SCRIPT_URL;
    script.async = true;
    script.onload = () => resolve(window.turnstile ?? null);
    script.onerror = () => { loader = null; resolve(null); };
    document.head.appendChild(script);
  });
  return loader;
}

export async function getBotCheckToken(action: string): Promise<string | null> {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  if (!siteKey) return null;
  const api = await loadTurnstile();
  if (!api) return null;

  return new Promise((resolve) => {
    const host = document.createElement('div');
    host.style.cssText = 'position:fixed;left:-10000px;top:0;width:1px;height:1px;overflow:hidden;';
    document.body.appendChild(host);

    let widgetId: string | undefined;
    const finish = (token: string | null) => {
      clearTimeout(timer);
      if (widgetId) api.remove(widgetId);
      host.remove();
      resolve(token);
    };
    const timer = setTimeout(() => finish(null), 8_000);

    widgetId = api.render(host, {
      sitekey: siteKey,
      action,
      callback: (token: string) => finish(token),
      'error-callback': () => { finish(null); return true; },
      'expired-callback': () => finish(null),
      'timeout-callback': () => finish(null),
    });
  });
}
```

次に、ヘッダーを付ける `fetch` のラッパーです。

```ts
export async function fetchWithBotCheck(url: string, init: RequestInit = {}) {
  const token = await getBotCheckToken('download');
  const headers = new Headers(init.headers);
  if (token) headers.set(TURNSTILE_HEADER, token);
  return fetch(url, { ...init, headers });
}
```

トークンはリクエストのたびに取り直してください。一度検証したトークンは、2 回目には失敗します。

チェックが実行できない場合は、トークンなしでリクエストを送り、判断はサーバーに任せます。こうするとクライアントは単純なままで、判断の場所も 1 か所に集まります。

## ステップ 3:有料の処理より前にサーバーで検証する

ガードは、保護するルートハンドラーの最初に動かします。返すのは、そのまま返せるレスポンスか、アクセスレベルのどちらかです。

```ts
// lib/free-tool-guard.ts
import 'server-only';
import { NextRequest, NextResponse } from 'next/server';

const SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const ALLOWED_HOSTS = new Set(['example.com', 'www.example.com', 'localhost']);

function isCrossSiteBrowserRequest(request: NextRequest): boolean {
  const site = request.headers.get('sec-fetch-site');
  if (site && !['same-origin', 'same-site', 'none'].includes(site)) return true;
  const origin = request.headers.get('origin');
  if (!origin) return false;
  try { return !ALLOWED_HOSTS.has(new URL(origin).hostname); } catch { return true; }
}

async function verifyToken(token: string, ip: string, secret: string): Promise<boolean> {
  try {
    const body = new URLSearchParams({ secret, response: token, remoteip: ip });
    const res = await fetch(SITEVERIFY_URL, { method: 'POST', body, signal: AbortSignal.timeout(8000) });
    const result = await res.json();
    if (!result.success) return false;
    // Test keys report example.com; real keys report the page's hostname.
    return ALLOWED_HOSTS.has(result.hostname) || result.hostname === 'example.com';
  } catch {
    return false;
  }
}

export async function guardFreeToolRequest(request: NextRequest) {
  if (isCrossSiteBrowserRequest(request)) {
    return { blocked: NextResponse.json({ error: 'Use this tool on example.com.', code: 'cross_site' }, { status: 403 }) };
  }

  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return { access: { signedIn: false } }; // not configured: skip the check

  const token = request.headers.get('x-turnstile-token');
  const verified = token ? await verifyToken(token, getClientIP(request), secret) : false;

  if (!verified) {
    if (await isSignedIn(request)) return { access: { signedIn: true } };
    return {
      blocked: NextResponse.json(
        { error: 'Please sign in to keep using this free tool.', code: 'bot_check_failed' },
        { status: 403 },
      ),
    };
  }

  const limited = await enforceIpRateLimits(request, 'free-tool', [
    { window: '1h', limit: 40 },
    { window: '1d', limit: 120 },
  ]);
  if (limited) return { blocked: limited };
  return { access: { signedIn: false } };
}
```

`getClientIP`、`isSignedIn`、`enforceIpRateLimits` は自分で用意するヘルパーです。私の場合は、`cf-connecting-ip` か `x-forwarded-for` を読み、リクエストヘッダーを渡して Better Auth の `getSession` を呼び、Redis でリクエスト数を数えています。

ルートハンドラーは最初にガードを呼びます。

```ts
// app/api/youtube-video/route.ts
export async function POST(request: NextRequest) {
  const guard = await guardFreeToolRequest(request);
  if (guard.blocked) return guard.blocked;
  return handleDownload(request, guard.access);
}
```

いくつか理由を補足します。

- **ホスト名のチェック。**サイトキーは公開されています。誰かが自分のページに貼れば、そこで有効なトークンが取れてしまいます。Cloudflare はトークンが作られたホスト名を返してくれるので、サーバーはそれ以外のホスト名のトークンを拒否します。
- **ログイン済みユーザーはチェックを飛ばす。**すでに身元が分かっていますし、デスクトップアプリはブラウザなしで bearer トークンを付けて同じルートを呼びます。セッションの確認はトークンが失敗したときだけ走るので、ログアウト中のトラフィックはそのコストを払いません。
- **シークレットがなければチェックしない。**キーのないローカル環境やプレビューデプロイも動き続けます。本番には必ずシークレットを入れてください。
- **高コストなフォールバックには予算を付ける。**私の YouTube ツールは、メインのプロバイダーが失敗すると有料のプロバイダーに切り替えます。ログアウト中の訪問者は、この切り替え用の 1 日の予算(1 日 80 回)を Redis で共有しているので、検証を通ったトラフィックでもプラン全体は使い切れません。

## ステップ 4:Captcha の代わりにログインを求める

不可視チェックに失敗する本物の人もいます。厳しめの広告ブロッカー、プライバシー DNS、古いブラウザなどです。普通なら Captcha を出すところですが、ログイン済みユーザーはチェックを飛ばせるので、ログインモーダルのほうが向いています。しかも、登録済みのユーザーが増えます。

クライアントでは 403 のボディを見て、ブラウザのイベントを発火します。

```ts
export const SIGN_IN_REQUIRED_EVENT = 'app:sign-in-required';

export function promptSignInIfBotCheckFailed(response: Response): Response {
  if (response.status !== 403) return response;
  response.clone().json()
    .then((body) => {
      if (body?.code === 'bot_check_failed') window.dispatchEvent(new CustomEvent(SIGN_IN_REQUIRED_EVENT));
    })
    .catch(() => {});
  return response;
}
```

レイアウトに 1 つだけ置いた小さなコンポーネントがこのイベントを待ち受け、既存のログインモーダルを開きます。ログイン後にもう一度ボタンを押せば、今度はセッションでリクエストが通ります。

## デプロイのバグ:バンドルにサイトキーがなかった

最初のデプロイの後、ログアウト中のダウンロードがすべて 403 になりました。サーバーにはシークレットがありました。でもブラウザのバンドルにサイトキーがなく、クライアントがトークンを取りにいかなかったので、サーバーはトークンのないリクエストを全部拒否していたのです。

`NEXT_PUBLIC_*` の変数は、**ビルド**時に JavaScript へ書き込まれます。Docker ビルドでは、Dockerfile で宣言しないと、ビルド変数は `next build` に渡りません。

```dockerfile
FROM node:22-bookworm-slim AS builder
# Public Turnstile site key, inlined into the browser bundle.
ARG NEXT_PUBLIC_TURNSTILE_SITE_KEY
ENV NEXT_PUBLIC_TURNSTILE_SITE_KEY=$NEXT_PUBLIC_TURNSTILE_SITE_KEY
RUN npm run build
```

Coolify では、その変数に「Build Variable」のチェックも入れてください。シークレットは実行時の変数のままにして、イメージには入れません。

デプロイを確認するには、ビルドされた JavaScript の中からキーを探します。

```bash
curl -s https://example.com/your-tool-page | grep -o '/_next/static/chunks/[^"]*\.js' | sort -u \
  | while read f; do curl -s "https://example.com$f" | grep -q '<your-site-key>' && echo "found in $f"; done
```

何も見つからなければ、ビルドにキーが渡っていません。

![図:サイトキーはビルド変数です。Coolify が Docker のビルド引数として渡し、Dockerfile の ARG が next build に受け渡して、ブラウザ用 JavaScript に書き込まれます。ARG の行がないと、ビルドはキーを受け取れず、ブラウザはトークンを送らず、ログアウト中のリクエストはすべて拒否されます。シークレットキーは実行時の変数で、API ルートが siteverify を呼ぶときだけ読み込まれます。](https://cdn.prosamik.com/blogs/protect-nextjs-api-routes-cloudflare-turnstile/turnstile-keys-build-vs-runtime-20261204.svg)

## テストする

| テスト | 期待する結果 |
| --- | --- |
| トークンなしで `curl -X POST https://example.com/api/youtube-video` | `403 bot_check_failed` |
| 同じリクエストに `Origin: https://other-site.com` ヘッダーを付ける | `403 cross_site` |
| 通常のブラウザ、ログアウト状態でツールのページを開く | ダウンロードできる。画面には何も出ない |
| Turnstile のスクリプトをブロックしたブラウザ | ログインモーダルが出る |
| ログイン済みのユーザー | トークンなしで動く |
| デプロイ後の本番アクセスログ | Windows、Android、iPhone の実ユーザーからの 200 |

よく出会うエラーコードが 2 つあります。

- **110200、domain not authorized。**ページのホスト名がウィジェットに登録されていません。`localhost` でよく起こります。ウィジェットに追加するか、テストキーを使ってください。
- **600010、automation detected。**Playwright や Puppeteer のような自動操作のブラウザは、たいてい失敗します。それが狙いなので、正常系は普通のブラウザで試し、自動テストではなく本番のログで確認してください。

## 遅延は増える?

少しだけ増えます。ほとんどはリクエストを送る前の時間です。数値は一般的な目安で、すべての端末で測ったわけではありません。

| ステップ | いつ | 目安のコスト |
| --- | --- | --- |
| Cloudflare のスクリプトを読み込む | ページでの最初のリクエスト | 100〜300 ms |
| トークンを作るバックグラウンドのチェック | リクエストのたび | 約 0.3〜1.5 秒。非力なスマホではもっと遅い |
| サーバーが siteverify を呼ぶ | ログアウト中のリクエストのたび | 約 50〜150 ms |

5〜60 秒かかるダウンロードと比べれば、ほとんど気づきません。問題になるのは、チェックがいつまでも終わらない訪問者です。以前は、クライアントが 15 秒のタイムアウトを待ってからトークンなしでリクエストを送っていました。ログには 12.6 秒かかったリクエストが 1 件あり、その後ログインモーダルが出ていました。

この遅延を目立たなくするために、2 つ変更しました。

**1. リンクを貼った時点でチェックを始める。**訪問者はリンクを貼り、少し眺めてから、ボタンを押します。この間はたいていチェックより長くかかります。document に 1 つリスナーを置き、対応する動画のリンクがどの input にも入った時点でチェックを開始します。だから、ツールのページごとにコードを足す必要はありません。

```ts
const SUPPORTED_LINK = /(youtube\.com|youtu\.be|tiktok\.com|instagram\.com|x\.com)\//i;

useEffect(() => {
  const onInput = (event: Event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)) return;
    const pasted = event instanceof ClipboardEvent ? event.clipboardData?.getData('text') ?? '' : '';
    if (SUPPORTED_LINK.test(pasted) || SUPPORTED_LINK.test(target.value)) prefetchBotCheckToken();
  };
  document.addEventListener('paste', onInput, true);
  document.addEventListener('input', onInput, true);
  return () => {
    document.removeEventListener('paste', onInput, true);
    document.removeEventListener('input', onInput, true);
  };
}, []);
```

ステップ 2 の関数を `createBotCheckToken` に改名し、その前に小さなキャッシュを置きます。トークンは Promise のまま保持するので、チェックの途中でクリックされても、2 回目のチェックを始めず、実行中のチェックを待ちます。

```ts
const PREFETCH_MAX_AGE_MS = 240_000; // tokens are valid for 300 s
let prefetched: { token: Promise<string | null>; at: number } | null = null;

export function prefetchBotCheckToken(): void {
  if (prefetched && Date.now() - prefetched.at < PREFETCH_MAX_AGE_MS) return;
  const entry = { token: createBotCheckToken('prefetch'), at: Date.now() };
  prefetched = entry;
  void entry.token.then((token) => {
    if (!token && prefetched === entry) prefetched = null;
  });
}

export async function getBotCheckToken(action: string): Promise<string | null> {
  const ready = prefetched;
  prefetched = null; // tokens are single-use
  if (ready && Date.now() - ready.at < PREFETCH_MAX_AGE_MS) return ready.token;
  return createBotCheckToken(action);
}
```

ここで大事なのは 3 点です。

- **トークンは 1 回限りなので、**リクエストが取得した瞬間にキャッシュを空にします。
- **先読みに失敗した場合は、その結果をそのまま返します。**クリック時に同じチェックをもう一度走らせても、ブロックされた訪問者の待ち時間が倍になるだけです。
- **Cloudflare のスクリプトの読み込みも貼り付け時点に移るので、**`preconnect` タグを別に用意する必要はありませんでした。監視できる input がないツールなら、ツールのページに `<link rel="preconnect" href="https://challenges.cloudflare.com">` を置くほうが簡単です。

**2. タイムアウトを 15 秒から 8 秒に短くする。**通常のチェックは、遅いスマホでも 2 秒かからずに終わります。8 秒たって終わっていなければ、まず終わりません。その場合は、ログインモーダルを見せたほうが訪問者のためです。

## プライバシーポリシー

Cloudflare の利用規約では、不可視モードを使うサイトは訪問者への告知が必要です。プライバシーポリシーのサードパーティサービスに Turnstile を加え、[Cloudflare Turnstile Privacy Addendum](https://www.cloudflare.com/turnstile-privacy-policy/) と [Cloudflare のプライバシーポリシー](https://www.cloudflare.com/privacypolicy/)へのリンクを載せてください。

## これで防げないもの

- **人が手で操作する本物のブラウザ。**チェックは通ります。1 人が使える量は、IP ごとの制限とフォールバックの予算で抑えます。
- **ログイン済みユーザーによる悪用。**ログイン済みはチェックを飛ばすので、高コストな処理にはユーザーごとの制限を付けてください。
- **ページのスクレイピング。**Turnstile が守るのは API ルートです。コンテンツのページは、キャッシュで安く保つ必要があります。[私の障害を直したのもこれです](/blogs/nextjs-dynamic-routes-503-scraper-coolify)。

## よくある質問

### Cloudflare Turnstile は無料ですか?
はい、不可視モードも含めた無料プランがあります。サイトを Cloudflare のプロキシや DNS に載せる必要はありません。

### 不可視 Turnstile で、訪問者には何か見えますか?
いいえ。ウィジェットは画面外で動いてトークンを返します。訪問者が気づくのはチェックに失敗したときだけで、私のサイトではパズルの代わりにログインモーダルが出ます。

### 他人が私のサイトキーを自分のサイトで使えませんか?
ウィジェットを描画することはできます。ただ、siteverify はトークンが作られたホスト名を返します。サーバーが自分のホスト名だけを受け付けていれば、そのトークンは拒否されます。

### Turnstile を入れたら、デプロイ後にすべてのリクエストが 403 になるのはなぜですか?
たぶんサイトキーがブラウザのバンドルに入っていません。`NEXT_PUBLIC_*` の変数はビルド時に決まるので、Docker ビルドにはキー用の `ARG` が必要で、ホスティングの管理画面でもビルド変数として渡す必要があります。

### localhost で Turnstile が失敗するのはなぜですか?
ウィジェットは、登録したホスト名にしかトークンを発行しません。ウィジェットに `localhost` を追加するか、開発中は Cloudflare のテストキーを使ってください。エラー 110200 は、ドメインが許可されていないという意味です。

### Turnstile のトークンはどれくらい有効ですか?
5 分間で、検証できるのは 1 回だけです。保護するリクエストごとに新しいトークンを取ってください。

## 次のステップ

- スクレイパーのトラフィックの中でコンテンツページを軽く保つ:[Coolify 上の Next.js アプリがスクレイパーで落ちた話](/blogs/nextjs-dynamic-routes-503-scraper-coolify)。
- 無料ツールを守る価値がある理由:[コンバージョンしなくても無料ツールを作る理由](/blogs/why-build-free-tools-even-if-they-dont-convert)。
- 同じアプリの安全なデプロイ:[Coolify での Next.js ヘルスチェック](/blogs/coolify-healthcheck-nextjs-docker-railpack)。

無料ツールを守れたら、そのページが Google で上位に出ているか、AI 検索で引用されているかを [Rankizz](rankizz:inline-guide-tracking) で追跡できます。
