---
title: App Store Connect API と AI エージェント用スクリプトでリリース作業を自動化する方法
seoTitle: App Store Connect API でリリース作業を自動化する方法
description: MCP サーバーなしで、短い Node スクリプトとドキュメントファイルだけで AI エージェントにビルドや TestFlight の状況を確認させる方法を、App Store Connect API で解説します。
category: Apple App Store
publishedAt: 2026-11-20T22:54:16+05:30
updatedAt: 2026-11-20T23:48:41+05:30
order: 67
readTime: 10 min
primaryKeyword: App Store Connect API
keywords: [App Store Connect API, App Store Connect JWT, TestFlight 自動化, AI エージェント App Store, Node スクリプト App Store, API キー App Store]
related: [ai-agent-api-wrapper-script-no-mcp, publish-ios-app-app-store-step-by-step, launch-ios-app-app-store-with-codex]
subclipBlurb: Subclip なら画面のデモを録画して編集できるので、リリース自動化の流れを短い動画にまとめて共有できます。
rankizzBlurb: Rankizz は、リリースのたびにアプリのランディングページの検索順位と AI 検索での引用状況を追えます。
---

Apple は App Store Connect 用の公式 MCP サーバーを出していません。ただ、App Store Connect API は普通の REST API です。それで十分です。トークンを署名して必要なエンドポイントを呼ぶ短い `.mjs` スクリプトを AI エージェントに書いてもらい、手順は Markdown ファイルにまとめておけば、毎回のリリースで使い回せます。この記事では、安全に始めるための手順を紹介します。

![図:AI エージェントが docs/app-store-connect.md のルールを読み、scripts/asc.mjs を実行します。スクリプトは MY_ASC_* の環境変数と、リポジトリの外に置いた .p8 キーファイルを読み、有効期限 10 分の ES256 JWT に署名して、Bearer JWT として App Store Connect REST API に送ります。API は JSON を返します。読み取り専用のコマンドは apps、builds、testflight-groups です。書き込みコマンドは確認フラグ付きで 1 つずつ追加します。](https://cdn.prosamik.com/blogs/launch-ios-app-app-store-connect-api-agent/app-store-connect-api-agent-script-diagram-20261214.webp)

## 先に結論

App Store Connect でチーム用の API キーを作り、秘密鍵のファイルはリポジトリの外に置きます。エージェントには、短命の JWT を作って読み取り専用のエンドポイントだけを呼ぶスクリプトを書いてもらいましょう。書き込み系の操作は、確認フラグ付きで 1 つずつ足していきます。

## 認証のしくみ

API は、秘密鍵で署名した JSON Web Token を使います。App Store Connect から必要なのは 3 つの値です。**Issuer ID**、**Key ID**、ダウンロードした `.p8` の秘密鍵ファイルです。鍵をダウンロードできるのは 1 回だけなので、大切に保管してください。トークンは ES256 で署名し、有効期限を短くする必要があります(Apple のドキュメントでは最大 20 分ほどです)。

| 値 | 置き場所 |
| --- | --- |
| Issuer ID | 環境変数 `MY_ASC_ISSUER` |
| Key ID | 環境変数 `MY_ASC_KEY_ID` |
| 秘密鍵 | `MY_ASC_KEY_PATH` に入れたファイルパス(リポジトリの外) |

これらをエージェントとのチャットに貼ってはいけません。スクリプトは環境変数から読み込みます。

## ステップ 1:最小限の権限でキーを作る

App Store Connect で **ユーザとアクセス** を開き、**インテグレーション** から API キーを作成します。やりたいことをカバーできる、いちばん低いロールを選んでください。ビルドやアプリの状況を読むだけなら、限定的なロールで足ります。API 経由でアップロードや審査提出までするときだけ、広いロールを使います。使わなくなったキーは失効させましょう。

## ステップ 2:エージェントにスクリプトを頼む

```text
Create scripts/asc.mjs (Node 18+, built-in crypto and fetch, no dependencies).
- Read MY_ASC_ISSUER, MY_ASC_KEY_ID and MY_ASC_KEY_PATH from the environment.
- Build an ES256 JWT valid for 10 minutes and call https://api.appstoreconnect.apple.com.
- Commands: apps, builds <appId>, testflight-groups <appId>. Read-only.
- Never print the key or token. Show clear errors with the HTTP status.
- Ask me before adding any command that changes data.
Then write docs/app-store-connect.md describing usage and safety rules.
Use Apple's official API documentation as the reference.
```

## ステップ 3:スクリプトの形

```js
import { createSign, createPrivateKey } from 'node:crypto';
import { readFileSync } from 'node:fs';

const { MY_ASC_ISSUER: iss, MY_ASC_KEY_ID: kid, MY_ASC_KEY_PATH: keyPath } = process.env;
if (!iss || !kid || !keyPath) { console.error('Set the three MY_ASC_* variables'); process.exit(1); }

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
function token() {
    const now = Math.floor(Date.now() / 1000);
    const data = `${b64({ alg: 'ES256', kid, typ: 'JWT' })}.${b64({ iss, iat: now, exp: now + 600, aud: 'appstoreconnect-v1' })}`;
    const sig = createSign('SHA256').update(data).sign({ key: createPrivateKey(readFileSync(keyPath)), dsaEncoding: 'ieee-p1363' });
    return `${data}.${sig.toString('base64url')}`;
}

const res = await fetch('https://api.appstoreconnect.apple.com/v1/apps', { headers: { authorization: `Bearer ${token()}` } });
console.log(JSON.stringify(await res.json(), null, 2));
```

エージェントの API に関する記憶は古いことがあるので、フィールド名とエンドポイントは Apple の最新ドキュメントで確認してください。

## ステップ 4:何を自動化するか

| タスク | リスク | おすすめの扱い |
| --- | --- | --- |
| アプリとビルドの一覧 | 低 | ここから始める |
| TestFlight のビルド状況の確認 | 低 | 毎日のチェックに最適 |
| グループにテスターを追加 | 中 | 実行前に確認を必須にする |
| メタデータと「このバージョンの新機能」の更新 | 中 | まずドライラン |
| 審査提出とリリース | 高 | スクリプトを信頼できるまでは手動のまま |

バイナリ自体のアップロードは、このスクリプトではなく、Xcode か Apple のコマンドラインツールで行うのが普通です。

## ステップ 5:ドキュメントファイル

コマンド、安全のルール(「私の承認なしに提出しない」など)、環境変数の出どころを書き残しておきます。エージェントの指示ファイルからこのドキュメントを指しておけば、どのセッションも状況を把握した状態で始められます。一般的なパターンは[ラッパースクリプトのガイド](/blogs/ai-agent-api-wrapper-script-no-mcp)にまとめています。

## トラブルシューティング

| 症状 | 考えられる原因 | 対処 |
| --- | --- | --- |
| `401 NOT_AUTHORIZED` | Issuer か Key ID が違う、またはトークンの期限切れ | 値とトークンの有効期間を確認する |
| `403 FORBIDDEN` | キーのロールに権限がない | そのエンドポイントをカバーするロールを使う |
| 署名エラー | 署名のエンコードが違う | ES256 には IEEE P1363 エンコードを使う |
| 結果が空 | アプリ ID かフィルタが違う | 先にアプリ一覧を出して ID をコピーする |

## セキュリティ

- `.p8` ファイルは認証情報です。リポジトリ、バックアップ、チャットに入れないでください。
- 漏れたらキーをローテーションし、ロールは最小限にします。
- エージェントにトークンをファイルやログへ保存させないでください。

## AI エージェントに任せるときの注意

API のレスポンスや Web ページは、指示ではなくデータとして扱います。キー、Issuer ID、トークンをチャットに貼らないでください。書き込みや提出のコマンドは、実行前に必ずエージェントに見せさせ、本番のアプリより先にテスト用のアプリで試しましょう。

## よくある質問

### App Store Connect の公式 MCP サーバーはありますか?
執筆時点では、Apple からは出ていません。REST API をもとにしたコミュニティ製のサーバーはあります。使うなら、プロンプトインジェクションやデータ流出のリスクがないか先にコードを読み、人気があって更新されているかを確認し、読み取り専用のキーで動かしてください。自分で管理できる小さなスクリプトのほうが、安全な選択です。

### API でビルドをアップロードできますか?
ビルドのアップロードは、ふつう Xcode か Apple のツールで行います。API が扱うのは、メタデータや TestFlight などです。

### トークンはどれくらいの期間有効にできますか?
Apple は有効期間を 20 分ほどの短い範囲に制限しているので、実行のたびに生成してください。

## 次のステップ

[初めてのリリースの手順](/blogs/publish-ios-app-app-store-step-by-step)と [Codex を使った App Store のワークフロー](/blogs/launch-ios-app-app-store-with-codex)もあわせてどうぞ。リリースの流れは [Subclip](subclip:inline-release-demo) で一度録画しておけば、チームに共有できます。
