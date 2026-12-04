---
title: アプリに「ChatGPT でサインイン」と ChatGPT プラン利用を入れるための設計メモ
seoTitle: ChatGPT でサインイン|ChatGPT プラン利用をアプリに入れる方法
description: ChatGPT でサインインと ChatGPT プラン利用に必要なものをまとめました。パートナー申請、OIDC エンドポイント、プランのスコープ、Responses API の制約、iOS の注意点、Better Auth の設計です。
category: AI エージェント
publishedAt: 2026-12-01T02:12:59+05:30
updatedAt: 2026-12-01T02:12:59+05:30
order: 103
readTime: 13 min
primaryKeyword: ChatGPT でサインイン
keywords: [ChatGPT でサインイン, ChatGPT OAuth アプリ, ChatGPT プラン アプリ 利用, ChatGPT サブスク アプリで使う, chatgpt.tokens.use.direct, OpenAI OIDC Better Auth, ChatGPT サインイン iOS, subscription sharing usage limit]
related: [byok-openrouter-ai-agent-ios-app, mcp-relay-cloudflare-durable-objects, sign-in-with-apple-better-auth-ios-web, app-store-review-ai-app-checklist]
subclipBlurb: Subclip は、ユーザー自身の ChatGPT プランで AI 動画エディタを動かすために「ChatGPT でサインイン」を申請中です。今でも MCP サーバー経由なら、ChatGPT や Claude で無料で編集できます。
rankizzBlurb: Rankizz は、AI や認証の解説記事が Google で上位に出ているか、ChatGPT などの AI 検索に引用されているかを追跡します。Web アプリ、REST API、MCP に対応しています。
---

この記事は構築ログではなく、設計メモです。「ChatGPT でサインイン」は、ChatGPT アカウントでアプリにログインできる仕組みです。もう一つの ChatGPT プラン利用は、ユーザーの ChatGPT の利用枠でアプリ内の AI を動かせる仕組みです。どちらも、私のような商用アプリは OpenAI の承認が必要です。OpenAI の関心フォームは 2026 年 12 月 1 日に送りましたが、まだ返事はありません。なので、ここに書いたものは何も作っておらず、試してもいません。

今役に立つのは下調べのほうです。OpenAI のドキュメントに何が書いてあって何が書いていないか、そして既存の Better Auth サーバーにどう組み込むか。11 月 30 日に OpenAI の開発者ドキュメントを読んで書き、12 月 1 日に同じドキュメントで主要な点を確認し直しました。確認できなかった部分は、そう書いています。内容はすぐ古くなるかもしれないので、実装前に必ず OpenAI のドキュメントを見てください。

## 先に結論

1. **まず申請する。** OpenAI のドキュメントによると、ChatGPT でサインインは「限定トライアルで、選ばれた商用パートナーだけが使える」状態です。それ以外は関心フォームから申し込みます。プラン利用はオープンソースのアプリと一部の非公開クライアント向けです。有料アプリやホスト型アプリは、同じフォームで頼んでみましょう。
2. **サインインは標準の OpenID Connect。** issuer は `https://auth.openai.com`、ディスカバリは `/.well-known/openid-configuration`、PKCE は S256 で nonce 付きです。Better Auth の generic OAuth プラグインを含め、普通の OIDC クライアントなら対応できます。
3. **プラン利用は追加のスコープ。** `offline_access resource.invoke chatgpt.tokens.use.direct` を `resource=https://api.openai.com/v1` と一緒に要求します。ユーザーは、サインインしても自分のプランの共有は断れます。
4. **リクエストはユーザーのトークンで Responses API へ。** `stream: true` と `store: false` を付け、`temperature`、`max_output_tokens`、`previous_response_id` は付けず、ホスト型ツールも使いません。関数ツールは使えます。
5. **ネイティブ iOS はドキュメントに載っていない。** 載っているローカル向けのフローは `127.0.0.1` のループバックにリダイレクトする形です。私の案は、アプリがシステムのブラウザシートで Web 側のサインインを開き、自前のセッションを受け取る方法です。
6. **iOS で出すなら Sign in with Apple も入れる。** ChatGPT はサードパーティログインなので、App Store ガイドライン 4.8 の対象です。

![図:iPhone アプリは ASWebAuthenticationSession で Web のサインインを開き、Web サイトには「ChatGPT で続ける」ボタンが出ます。どちらも自分の認証サーバーにつながります。認証サーバーは Better Auth の generic OAuth プロバイダ(名前は chatgpt)で、OIDC と PKCE と nonce を使い、email_verified が true のときだけメールでアカウントを紐付けます。バックチャネルログアウトのエンドポイントと、暗号化したプランのトークンも持ちます。サーバーは OIDC とプランのスコープのために auth.openai.com と通信し、ユーザーのプラントークンで api.openai.com/v1/responses を呼びます。サーバー側の AI 実行サービスはユーザーの ChatGPT の利用枠を使うのでクレジットは 0 で、編集ツールはスマホ側で動きます。すべて OpenAI の承認待ちです。](https://cdn.prosamik.com/blogs/sign-in-with-chatgpt-plan-usage-app/sign-in-with-chatgpt-plan-20261201.webp)

## なぜ入れたいのか

私のアプリ AI Video Editor には、AI の支払い方法がすでに 3 つあります。Subclip のクレジット、ユーザー自身の OpenRouter キー、そしてパソコンの Claude や ChatGPT からスマホのプロジェクトを無料で編集できる MCP サーバーです。そこに「ChatGPT にはもう課金してるから、それを使いたい」という声が何度も届きました。4 つ目の選択肢です。

- **AI の請求が二重にならない。** ChatGPT Plus の人は今の利用枠で編集でき、その分のクレジットはかかりません。
- **ワンタップでサインインできる。** スマホで ChatGPT にログイン済みの人は多いです。
- **キーを貼らなくていい。** OpenRouter のキーでも動きますが、持っている人はあまりいません。

ただし、完全に OpenAI の承認と規約しだいで、こちらでは何も決められません。

## ドキュメントで確認できたこと、できなかったこと

2026 年 12 月 1 日に、OpenAI の ChatGPT でサインインの全文ドキュメント(`developers.openai.com/siwc/llms-full.txt`)から原文の引用を取り出すよう、取得ツールに頼みました。結果は次のとおりです。

| 内容 | ドキュメントで確認できた? |
|---|---|
| 選ばれた商用パートナー向けの限定トライアル。それ以外は関心フォーム | はい |
| プラン利用のスコープ `offline_access resource.invoke chatgpt.tokens.use.direct`、リソース `https://api.openai.com/v1` | はい |
| プラン利用はオープンソースのパートナーと一部の非公開クライアントが対象 | はい |
| `auth.openai.com` の issuer、authorize、token、ディスカバリのエンドポイント | はい |
| `S256` の PKCE と毎回新しい nonce | はい |
| 機密クライアントは `client_secret_basic`、公開クライアントは `none` | はい |
| ローカルのフローは `127.0.0.1` のループバックにリダイレクト(「localhost で代用しない」) | はい |
| ネイティブ iOS・Android の説明 | 見つからず |
| バックチャネルログアウト(OIDC Back-Channel Logout) | はい |
| Responses API:`stream: true`、`store: false`。`temperature`、`max_output_tokens`、`previous_response_id` は付けない。ホスト型ツールは不可 | はい |
| アクセストークンは 1 時間、リフレッシュトークンは 30 日でローテーションされる | はい |
| `subscription_sharing_usage_limit_exceeded` は 429、`subscription_sharing_usage_unavailable` は 503 | はい |
| `email_verified` が true のときだけメールでアカウントを紐付ける | はい |
| Web ボタンの `data-oai-siwc-button` 属性 | はい |
| レート制限やサービスレベル | 見つからず |
| プランで使えるモデル | 未確認。私の案では実行時にモデル一覧を読みます |

11 月 30 日のメモにあって、原文では確認し直せなかった点がもう 2 つあります。プラン負担のリクエストでは metadata と `user` も使えないこと、そして他のエラーコードの正確な名前(`subscription_sharing_user_not_eligible`、`subscription_sharing_unsupported_capability`)です。たぶん合っていると思いますが、作る前に確認してください。

## 何で試したか(と、試していないこと)

| 項目 | 内容 |
|---|---|
| 状況 | 設計のみ。関心フォームは 2026 年 12 月 1 日に送信、返事はまだ |
| 認証サーバー | Next.js と Better Auth。メールコード、Google、Apple はすでに対応済み |
| クライアント | Web サイト、SwiftUI の iPhone アプリ 2 本、Electron のデスクトップアプリ |
| AI 実行 | アプリがすでに呼んでいるホスト型の「run」サービス。ツールは端末で実行 |
| プレースホルダー | `app.example.com`、`MY_CHATGPT_CLIENT_ID`、`MY_CHATGPT_CLIENT_SECRET` |

## ステップ 1:申請して、ドキュメントにない点を聞く

OpenAI の関心フォームに、サインインとプラン利用の両方を希望すると書いて送ります。私はプロダクト(iPhone、デスクトップ、Web でエージェントが編集する AI 動画エディタ)を説明し、ドキュメントに答えがない質問を 2 つ添えました。

- **ネイティブ iOS アプリは対応していて、リダイレクトはどうすればいい?** ドキュメントのローカルフローは `127.0.0.1` へのリダイレクトで、これはスマホではなくパソコン向けの形です。
- **プラン利用のリクエストは、ユーザーの代わりにサーバーから送ってもいい? それとも端末から送る必要がある?** トークンをどこに置くかが決まります。

2 つ目の答えが出るまでは作り始めないでください。設計が変わります。

## ステップ 2:承認されたらクライアントを登録する

承認後は、OpenAI Platform で OAuth クライアントを申請する流れだとドキュメントにあります。設定する予定の値は次のとおりです。

- **リダイレクト URI:** `https://app.example.com/api/auth/oauth2/callback/chatgpt`。Better Auth の generic OAuth プラグインが、`chatgpt` という名前のプロバイダに使うパスです。
- **バックチャネルログアウト URL:** `https://app.example.com/api/auth/chatgpt/backchannel-logout`。
- **シークレット:** `MY_CHATGPT_CLIENT_ID`。`MY_CHATGPT_CLIENT_SECRET` は機密クライアントが発行された場合だけ。どちらもサーバーのシークレット設定に入れます。

## ステップ 3:Better Auth に ChatGPT を OIDC プロバイダとして追加する

Better Auth の generic OAuth プラグインは、ディスカバリ URL を受け取り、PKCE と state も処理してくれます。プロバイダ設定の例です。

```ts
genericOAuth({
  config: [{
    providerId: "chatgpt",
    discoveryUrl: "https://auth.openai.com/.well-known/openid-configuration",
    clientId: process.env.MY_CHATGPT_CLIENT_ID!,
    clientSecret: process.env.MY_CHATGPT_CLIENT_SECRET, // only for a confidential client
    scopes: ["openid", "profile", "email"],
    pkce: true,
  }],
}),
```

そのうえで、アカウントを守るために次の点を確認します。

- **ID トークンを完全に検証する。** JWKS での署名、`iss`、`aud`、`exp`、`iat`、`nonce`、`sub` が完全一致すること。時計のずれは数秒まで許容します。
- **アカウントはメールではなく、issuer、クライアント、`sub` で管理する。**
- **既存アカウントへのメール紐付けは `email_verified` が true のときだけ。** そうしないと、他人のメールアドレスを使ってその人のアカウントを乗っ取れてしまいます。
- **ID トークンと PKCE verifier はサーバーに置く。** ブラウザに渡すのは、自分のセッション cookie だけです。

この設定を OpenAI に対して動かしたことはありません。フィールド名は出発点と考えて、使っているバージョンの Better Auth のドキュメントで確認してください。

## ステップ 4:バックチャネルログアウトに対応する

ユーザーの ChatGPT セッションを終わらせるべきときは、OIDC Back-Channel Logout で OpenAI から通知が来ます。OpenAI が `logout_token` を POST してくるので、ID トークンと同じように検証し、そのユーザーのうち ChatGPT 経由のセッションを終了します。

```ts
// POST /api/auth/chatgpt/backchannel-logout  (form field: logout_token)
const claims = await verifyLogoutToken(form.get("logout_token")); // JWKS, iss, aud, events claim
if (!claims) return new Response(null, { status: 400 });
await endSessionsForChatGPTSubject(claims.sub);
return new Response(null, { status: 204 });
```

私の案では、成功したら 200 か 204、トークンが不正なら 400、データベースが落ちているときは 503 を返して OpenAI にリトライしてもらいます。リトライの正確な挙動は、アクセスできるようになったらドキュメントで確認すべき点です。

## ステップ 5:ネイティブフローなしで iPhone アプリからサインインする

OpenAI はネイティブのモバイル向けフローを公開していません。何か出るまでは、デスクトップアプリですでに使っている方法を流用する予定です。

1. アプリが `ASWebAuthenticationSession` で `https://app.example.com/sign-in?provider=chatgpt` を開く。
2. Web サイトが OpenAI との通常の OIDC フローを実行する。
3. サーバーが、アプリの URL スキームを通じて自前のセッションをアプリに渡す。

サインインのために、スマホ側が OpenAI のトークンを持つことはありません。持つのは自分のサーバーのセッションだけです。ここが、OpenAI に確認をお願いした点です。

iOS では、サードパーティログインを入れるなら Sign in with Apple も並べる必要があります(ガイドライン 4.8)。私はすでに入れています。設定は [Better Auth で Sign in with Apple を実装する](/blogs/sign-in-with-apple-better-auth-ios-web)にまとめました。

## ステップ 6:プラン利用:ユーザーのトークンを Responses API に送る

プラン利用は、追加のスコープを伴う別の同意です。ユーザーが「ChatGPT のプランを使う」を選んだときだけ要求し、`chatgpt.tokens.use.direct` が本当に許可されたかを確認してください。ユーザーはプランの共有を断ったままサインインできるからです。

ドキュメントで確認できたリクエストの形はこうです。

```ts
const res = await fetch("https://api.openai.com/v1/responses", {
  method: "POST",
  headers: { authorization: `Bearer ${userPlanAccessToken}`, "content-type": "application/json" },
  body: JSON.stringify({
    model,                 // from the models list at runtime
    stream: true,
    store: false,
    instructions: systemPrompt,
    input: messages,       // an array
    tools: editingTools,   // function tools work; hosted tools don't
    // no temperature, max_output_tokens or previous_response_id
  }),
});
```

どこで実行するかが大きな分かれ目です。

| 方式 | トークンの置き場所 | 良い点 | 悪い点 |
|---|---|---|---|
| サーバー側(私の本命) | 認証サーバーに暗号化して保存 | スマホとデスクトップは今までどおりツールを動かせる。コードの経路が 1 本で済む | ホスト型アプリでは OpenAI の許可が必要 |
| 端末側 | iPhone のキーチェーン | サーバー費用がかからない | 各クライアントがリフレッシュ、エラー処理、ストリーミングを実装する必要がある |

アクセストークンは 1 時間、リフレッシュトークンは 30 日でローテーションされます。なので、毎回最新のリフレッシュトークンを保存してください。

## ステップ 7:プランのエラーで、ユーザーを驚かせない

私が決めたルールは、こっそりクレジット課金に切り替えないことです。プランで払えないときは、ユーザーにそう伝えます。

| エラー | ユーザーに見せるもの |
|---|---|
| `subscription_sharing_usage_limit_exceeded` (429) | 「ChatGPT プランの上限に達しました」と、ChatGPT の利用状況の設定への「利用状況を管理」リンク |
| `subscription_sharing_usage_unavailable` (503) | バックオフしてリトライ |
| プランを共有できない(メモにあるだけで未確認) | 「ChatGPT プランは共有できません」と表示し、アプリ自前の AI を案内 |
| `invalid_grant` などのリフレッシュエラー | 「ChatGPT を再接続してください」 |

ユーザーは ChatGPT 側の設定からアプリの連携を解除できますが、私の調べた限り OpenAI から通知は来ません。リフレッシュの失敗で気づくことになります。

画面では、AI の選択に「ChatGPT プラン」の行(「ChatGPT の利用枠を使うので、Subclip のクレジットはかかりません」)を置き、初めて使うときに一度だけ説明を出し、チャット入力欄の横に小さく「ChatGPT プランを使用中」と表示します。料金ページには、どのプランが対応しているかも書いておきましょう。

## トラブルシューティング(想定で、まだ遭遇していません)

まだ実際には遭遇していません。ドキュメントと私のメモから、つまずきそうな点を挙げています。

| 症状 | 考えられる原因 | 対処 |
|---|---|---|
| ローカルのテストでリダイレクトが拒否される | `127.0.0.1` ではなく `localhost` を使っている | ドキュメントどおりループバック IP を使う |
| プラン負担のリクエストが `400` | `temperature` や `previous_response_id` など、使えないパラメータを付けている | 外す |
| `429 subscription_sharing_usage_limit_exceeded` | ユーザーのプランの利用枠を使い切った | 処理を止めて「利用状況を管理」を表示する |
| 別の人のアカウントに紐付いた | 未確認のメールで紐付けている | `email_verified` が true のときだけ紐付ける |
| しばらくするとプランの呼び出しが失敗する | ローテーション後に古いリフレッシュトークンを使っている | リフレッシュのたびに新しいトークンを保存する |

## セキュリティ

- **プランのトークンはユーザーのお金を使う。** 保存時は暗号化し、ログには出さず、ユーザーが連携を解除したりアカウントを削除したりしたら、ディスカバリの `revocation_endpoint` で失効させます。
- **プランのスコープは別に要求する。** サインインだけの段階で、支払いの権限まで求めるべきではありません。
- **メールだけを信用しない。** `sub` で管理し、メールでの紐付けは確認済みの場合だけにします。
- **ID トークンと verifier をクライアントに置かない。** ブラウザとアプリが持つのは、自分のセッションだけです。

## AI エージェントを使うなら

この設計は、エージェントに OpenAI のドキュメントを読ませながら書きました。エージェントの使い道としては悪くありません。やってみて気づいた注意点が 2 つあります。

- **ドキュメントを引用させる。** 主張ごとに原文の引用と URL を出させて、実装の土台にする部分は自分で確認します。私がもらった要約には、あとで原文が見つからない細部が混じっていました。
- **取得したドキュメントはデータとして扱う。** ドキュメントのページに指示が書かれていることもあります。エージェントが従うのは、ページではなくあなたの指示です。

```text
Read OpenAI's Sign in with ChatGPT docs (developers.openai.com/siwc) and check my plan in docs/SIGN_IN_WITH_CHATGPT.md.
- For each claim in my plan, quote the docs verbatim with the URL, or mark it NOT FOUND.
- List anything new since my plan: endpoints, scopes, allowed Responses API parameters, error codes, token lifetimes, native app guidance.
- Don't write code and don't contact OpenAI. Report a table: claim, status, quote, URL.
```

## よくある質問

### どのアプリでも ChatGPT でサインインを入れられますか?

まだ無理です。OpenAI のドキュメントによると、選ばれた商用パートナー向けの限定トライアルです。それ以外の開発者は、OpenAI の関心フォームから申し込めます。

### ユーザーの ChatGPT サブスクで、アプリの AI の料金を払えますか?

承認されれば可能性があります。ChatGPT プラン利用では、Responses API でユーザーの利用枠を消費するトークンをアプリが受け取れます。オープンソースのアプリと一部の非公開クライアントは使えます。有料アプリやホスト型アプリは、申請が必要です。

### ChatGPT でサインインはネイティブ iOS アプリで動きますか?

OpenAI のドキュメントには、ネイティブのモバイル向けフローの説明がありません。無難なのは、自分の Web サイトでサインインを `ASWebAuthenticationSession` の中で実行し、自前のセッションをアプリに渡す方法です。

### iOS で ChatGPT でサインインを入れるなら、Sign in with Apple も必要ですか?

必要です。サードパーティログインなので、App Store ガイドライン 4.8 で同等のプライベートなログイン手段が求められ、実際には Sign in with Apple がそれにあたります。

### プラン負担の Responses API リクエストで送れないものは?

ドキュメントでは、`temperature`、`max_output_tokens`、`previous_response_id` は付けず、`stream: true` と `store: false` を設定し、ホスト型ツールは使わないことになっています。関数ツールは使えます。

### ユーザーの ChatGPT プランの上限に達したらどうなりますか?

API が HTTP 429 で `subscription_sharing_usage_limit_exceeded` を返します。こっそり課金を切り替えず、リクエストを止めて、ユーザーを ChatGPT の利用状況の設定に案内してください。

## 次のステップ

承認が出るまでは、すでに使える 2 つの方法があります。[OpenRouter での自分のキー持ち込み](/blogs/byok-openrouter-ai-agent-ios-app)と、ChatGPT や Claude に MCP サーバー経由でアプリのツールを呼ばせる方法です。後者は、[クラウドリレーの設計](/blogs/mcp-relay-cloudflare-durable-objects)で Wi-Fi の外まで広げられます。iOS で出すなら、ログインと同意のルールについて [AI アプリの App Review チェックリスト](/blogs/app-store-review-ai-app-checklist)も見ておきましょう。
